# Painel SISTEMAS A.L.N — Lojistas (estilo ROTA PRIME)

Painel remoto no Google Apps Script + arquivo no GitHub.  
Serve para **bloquear / transferir / excluir / ver** chaves do PDV de qualquer lugar (celular ou PC).

**Gerar e “ativar” pelo celular** (igual ROTA PRIME):  
1. No painel remoto → **+ GERAR CHAVE**  
2. Envie a chave ao lojista  
3. Ele cola no PDV e ativa **com internet** (não precisa do seu PC ligado)  
4. Se clonarem/revenderem → **Bloquear** ou **Transferir** no celular  

O painel local (`Abrir-Painel-Licencas.bat`) continua opcional.

## Arquivo no GitHub

https://github.com/ALN2025/PDV-ERP/blob/main/license/controle_pdv.json

O PDV lê:

https://raw.githubusercontent.com/ALN2025/PDV-ERP/main/license/controle_pdv.json

## 1. Criar o script no Google

1. Abra https://script.google.com → novo projeto (ex.: `ALN PDV Lojistas`).
2. Apague o `Código.gs` padrão.
3. Cole **tudo** de `license/apps_script_pdv_lojistas.gs`.
4. Salve (Ctrl+S).

## 2. Propriedades do script

**Configurações do projeto → Propriedades do script:**

| Propriedade       | Uso                                      |
|-------------------|------------------------------------------|
| `GITHUB_TOKEN`    | Token GitHub com permissão Contents R/W no repo `ALN2025/PDV-ERP` |
| `REGISTER_SECRET` | Senha do painel (você inventa; não compartilhe) |

## 3. Implantar (App da Web)

1. **Implantar → Nova implantação → App da Web**
2. Executar como: **Eu**
3. Quem tem acesso: **Qualquer pessoa**
4. Implantar e copiar a URL `/exec`

Depois de cada alteração no `.gs`: **Gerenciar implantações → lápis → Nova versão → Implantar**.

## 4. Abrir o painel

```
https://script.google.com/macros/s/SEU_ID/exec?key=SUA_REGISTER_SECRET
```

Salve nos favoritos. Só você deve ter esse link.

### No painel você pode

- **+ GERAR CHAVE** (nome + plano) → cria `ALN-XXXX-XXXX`
- Registrar / atualizar lojista
- Bloquear (revenda / clone)
- Desbloquear
- Transferir (desvincula PCs — força nova ativação)
- Excluir da lista
- Atualizar listas (lê o GitHub)

## 5. Fluxo diário recomendado

1. No painel remoto: nome do lojista + plano → **+ GERAR CHAVE**
2. Copie a chave e envie ao cliente (chat ML / WhatsApp)
3. Se clonarem ou revenderem: **Bloquear** ou **Transferir** aqui
4. O PDV do lojista, com internet, aplica no próximo check

## Segurança

- Quem não souber `?key=...` não entra.
- Não publique o link completo.
- `GITHUB_TOKEN` fica só nas propriedades do Apps Script.
