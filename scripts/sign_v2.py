"""Minimal APK Signature Scheme v2 signer (RSA-PKCS1v15-SHA256)."""
import struct, hashlib, sys, os, datetime
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding

src, dst, keydir = sys.argv[1], sys.argv[2], sys.argv[3]
# Preserva a convenção antiga se já existe uma chave deste app.
prefix = "libra" if os.path.exists(os.path.join(keydir, "libra-key.pem")) else "muv"
kp, cp = os.path.join(keydir, prefix + "-key.pem"), os.path.join(keydir, prefix + "-cert.pem")
if os.path.exists(kp):
    key = serialization.load_pem_private_key(open(kp, "rb").read(), None)
    cert = x509.load_pem_x509_certificate(open(cp, "rb").read())
else:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Muv"), x509.NameAttribute(NameOID.COUNTRY_NAME, "BR")])
    now = datetime.datetime(2026, 12, 1, tzinfo=datetime.timezone.utc)
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(x509.random_serial_number()).not_valid_before(now)
            .not_valid_after(now + datetime.timedelta(days=365 * 30)).sign(key, hashes.SHA256()))
    open(kp, "wb").write(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    open(cp, "wb").write(cert.public_bytes(serialization.Encoding.PEM))

data = open(src, "rb").read()
eocd = data.rfind(b"PK\x05\x06")
cd_size, cd_off = struct.unpack_from("<II", data, eocd + 12)
s1, s2, s3 = data[:cd_off], data[cd_off:eocd], bytearray(data[eocd:])

def lp(b): return struct.pack("<I", len(b)) + b

def chunks_digest(sections):
    ds = []
    for sec in sections:
        for i in range(0, len(sec), 1 << 20):
            c = sec[i:i + (1 << 20)]
            ds.append(hashlib.sha256(b"\xa5" + struct.pack("<I", len(c)) + c).digest())
    return hashlib.sha256(b"\x5a" + struct.pack("<I", len(ds)) + b"".join(ds)).digest()

ALGO = 0x0103
digest = chunks_digest([s1, s2, bytes(s3)])  # s3 CD offset == original offset (block start)
cert_der = cert.public_bytes(serialization.Encoding.DER)
signed_data = lp(lp(struct.pack("<I", ALGO) + lp(digest))) + lp(lp(cert_der)) + lp(b"")
sig = key.sign(signed_data, padding.PKCS1v15(), hashes.SHA256())
pub = key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
signer = lp(signed_data) + lp(lp(struct.pack("<I", ALGO) + lp(sig))) + lp(pub)
v2 = lp(lp(signer))
pair = struct.pack("<Q", 4 + len(v2)) + struct.pack("<I", 0x7109871a) + v2
size = len(pair) + 8 + 16
block = struct.pack("<Q", size) + pair + struct.pack("<Q", size) + b"APK Sig Block 42"
struct.pack_into("<I", s3, 16, cd_off + len(block))
open(dst, "wb").write(s1 + block + s2 + bytes(s3))
print("signed", dst, len(block))
