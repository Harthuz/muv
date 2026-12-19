# Muv e PostgreSQL

O serviço recebe o acervo de um único aparelho. Use a porta `8789` no APK e mantenha o HTTP dentro de uma VPN privada. Autorize apenas o IPv4 fixo do aparelho no firewall. A VPN autentica o dispositivo. Evite redes em que vários clientes compartilham o IP de origem.

## Preparar um servidor novo

Exemplo para o contêiner `dev_postgres`, com PostgreSQL 17 e porta local `5434`. Use Node.js 22 e execute na raiz do repositório. Se o banco já existe, pule a criação e confira as permissões com o administrador.

```bash
npm ci --prefix sync
docker exec -it dev_postgres createuser -U admin --pwprompt muv_writer
docker exec dev_postgres createdb -U admin muv
docker exec -i dev_postgres psql -U admin -d muv -v ON_ERROR_STOP=1 < sync/schema.sql
docker exec -i dev_postgres psql -U admin -d muv -v ON_ERROR_STOP=1 <<'SQL'
REVOKE ALL ON DATABASE muv FROM PUBLIC;
GRANT CONNECT ON DATABASE muv TO muv_writer;
GRANT USAGE ON SCHEMA public TO muv_writer;
GRANT INSERT, UPDATE, SELECT(id,revision,total) ON acervo_snapshot TO muv_writer;
SQL
```

Substitua os IPs de exemplo e informe a senha do usuário criado acima. Guarde as credenciais fora do repositório.

```bash
export VPN_IP=10.8.0.1 PHONE_IP=10.8.0.2 SYNC_PORT=8789
export PGPORT=5434 PGDATABASE=muv PGUSER=muv_writer
read -rsp 'Senha do PostgreSQL ' PGPASSWORD
export PGPASSWORD
npm start --prefix sync
```

No APK, informe o IP do computador e a porta de sincronização. Para servir a versão web, defina também `APP_ORIGIN` com a origem exata da página, sem barra final. O serviço atende HTTP na VPN. Uma página HTTPS precisa de um endpoint HTTPS compatível.

## Verificar a conexão

No navegador do celular autorizado, abra `http://IP-DO-PC:8789/muv/status`. Esse teste verifica a conexão com o serviço. Confira a gravação no banco pelo terminal do computador.

```bash
docker exec -it dev_postgres psql -U admin -d muv
```

```sql
SELECT synced_at AT TIME ZONE 'America/Sao_Paulo' AS ultimo_envio, total
FROM acervo_snapshot;

SELECT item->>'title' AS titulo
FROM acervo_snapshot
CROSS JOIN LATERAL jsonb_array_elements(payload->'movies') AS item
ORDER BY titulo;
```

Para instalações com systemd de usuário, consulte `systemctl --user status muv-sync` e `journalctl --user -u muv-sync -n 20`. Um POST com código 200 confirma a gravação. O código 403 indica aparelho ou origem não autorizados, 409 indica conflito de revisão, 422 indica acervo vazio ou inválido e 503 indica falha no banco.

## Testes

Execute `npm test --prefix sync`. Para testar também a gravação, configure as variáveis do PostgreSQL para um banco de teste vazio com a tabela criada e execute `TEST_PG=1 npm test --prefix sync`. O teste reverte as alterações ao terminar.
