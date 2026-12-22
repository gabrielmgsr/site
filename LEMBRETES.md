# Lembretes do casal

## Antes de publicar

1. No projeto Firebase `site-7386d`, confira se o plano Blaze já está ativo e revise os custos de Cloud Functions e Cloud Scheduler antes de habilitar a cobrança.
2. Em Configurações do projeto → Cloud Messaging → Configuração da Web, gere ou reutilize o par de chaves Web Push. Use apenas a chave pública no parâmetro `PUBLIC_VAPID_KEY`.
3. Confira as regras do Firestore. A coleção `privateReminders` deve ficar acessível somente pelo Admin SDK. Dentro de `match /databases/{database}/documents`, mantenha as regras da galeria e bloqueie os clientes para a nova coleção.

   ```
   match /privateReminders/{document} {
     allow read, write: if false;
   }
   ```

   Uma permissão mais ampla que também corresponda a esse caminho continua valendo. Remova essa sobreposição antes de cadastrar celulares. Verifique no simulador que usuários autenticados e visitantes não podem ler nem gravar nesses documentos.
4. Com a CLI do Firebase autenticada no projeto e Node.js 22, execute na raiz do site:

   ```
   npm --prefix functions ci
   npm --prefix functions test
   firebase deploy --project site-7386d --only functions:manageReminders,functions:dailyReminders
   ```

   Informe a chave pública quando solicitada. Publique o site em HTTPS com o manifesto, o ícone, o script de notificações e o service worker na mesma pasta do HTML.

Após configurar o servidor e verificar as regras, altere `data-enabled="false"` para `data-enabled="true"` em `#push-status` no arquivo `index.html` e publique a página atualizada.

## Cadastro

No Android, abra o site no Chrome. No iPhone com iOS 16.4 ou superior, use o Safari → Compartilhar → Adicionar à Tela de Início e abra pelo ícone. Em cada aparelho, abra **Lembretes do casal**, toque em **Ativar neste celular**, digite a senha do site e toque em **Permitir notificações**.

Cada vaga aceita o primeiro navegador cadastrado com a conta compartilhada. O nome da vaga vem do navegador e não identifica o dono do aparelho. Confirme no console do Firestore que só existem os documentos esperados, `android` e `iphone`. Não compartilhe os tokens. Antes de mudar de celular ou navegador, desative os avisos no anterior. Se ele estiver indisponível, o administrador pode remover somente a vaga correspondente.

O agendamento roda às 12h UTC, equivalentes a 8h UTC−4. O horário efetivo depende da conectividade e das permissões do aparelho. O segundo contador só gera avisos enquanto houver uma data salva em `momentos/entrega-alianca`.
