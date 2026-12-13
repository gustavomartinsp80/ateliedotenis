# Ateliê do Tênis · Sistema de OS

Em produção: https://lucianotmelo.github.io/ateliedotenis/ (GitHub Pages deste repositório) + projeto Supabase `atelie-do-tenis` (São Paulo).


Site estático (GitHub Pages) + banco, login e arquivos no Supabase.

## Arquivos
- `index.html` – o sistema (telas, regras, PDFs, etiquetas).
- `supa.js` – ligação com o Supabase.
- `config.js` – URL do projeto e chave pública (preencher).
- `vendor/supabase.js` – biblioteca oficial do Supabase (v2.120.0), incluída no projeto.
- `supabase/schema.sql` – banco, regras de acesso por loja, arquivos e dados iniciais.
- `supabase/auditoria.sql` – auditoria compacta (só o que mudou), uso de espaço e limpeza automática após 24 meses.
- `logo.jpg`, `.nojekyll`.

## Publicar (uma vez)

### 1. Supabase
1. Crie um projeto (região **South America (São Paulo)**). Guarde a senha do banco num lugar seguro; ela não vai para o sistema.
2. Menu **SQL Editor › New query**: rode `supabase/schema.sql` e depois `supabase/auditoria.sql`.
3. Menu **Project Settings › API** (ou **API Keys**): copie a **Project URL** e a chave **anon / publishable**. Cole no `config.js`.
   Nunca use a chave **service_role / secret** no `config.js`.

### 2. GitHub
1. Crie um repositório **público**, por exemplo `atelie-do-tenis`.
2. **Add file › Upload files**: arraste todo o conteúdo desta pasta (incluindo as pastas `vendor` e `supabase` e o arquivo `.nojekyll`). **Commit changes**.
3. **Settings › Pages**: Source = **Deploy from a branch**, branch **main**, pasta **/ (root)**, **Save**. Em cerca de 1 minuto o endereço aparece no topo da página (ex.: `https://SEU-USUARIO.github.io/atelie-do-tenis/`).

### 3. Ligar o login ao endereço
No Supabase, **Authentication › URL Configuration**:
- **Site URL**: o endereço do GitHub Pages.
- **Redirect URLs**: o mesmo endereço.

### 4. Primeiro acesso
1. Abra o endereço e clique em **Criar acesso** com o seu e-mail. **O primeiro cadastro vira dono.**
2. Confirme pelo link que chega no e-mail e entre com a senha.
3. Funcionários: cada um clica em **Criar acesso**. Eles aparecem em **Configurações › Usuários** como "sem acesso"; você escolhe a função e a loja.

## Quem acessa o quê (garantido pelo banco)
| Função | Vê | Altera |
|-|-|-|
| Dono | tudo | tudo |
| Atendente | configurações e só a própria loja | OS, vendas e saídas de caixa da própria loja |
| Operação central | todas as OS e o financeiro de leitura | etapas das OS |
| Contador | tudo (leitura) | nada |
| Sem função | nada | nada |

## Observações
- Plano gratuito do Supabase: o projeto pausa depois de 1 semana sem uso e não tem backup automático. Para operação real, o plano Pro remove a pausa e inclui backup.
- O envio de e-mails padrão do Supabase (confirmação e senha) tem limite baixo por hora. Com muitos cadastros de uma vez, configure um SMTP próprio em **Authentication › Emails**.
- Domínio próprio: **Settings › Pages › Custom domain** no GitHub e depois atualize a Site URL no Supabase.
