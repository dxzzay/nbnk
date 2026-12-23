# recomeça — Conta digital demonstrativa

PWA de demonstração com identidade azul-escuro, ciano e branco.

## Recursos
- Cadastro e login de contas demonstrativas individuais
- Destinatários Pix fictícios separados por conta
- Busca de destinatários por chave de teste
- Confirmação com PIN demonstrativo `0000`
- Registro temporário de simulações e comprovante sem valor financeiro
- Notificação no dispositivo quando a permissão estiver ativa
- Portfólio de serviços

## Segurança e limites
Este projeto não é uma instituição financeira, não se conecta ao sistema Pix, não movimenta dinheiro real e não emite comprovante bancário. Use somente nomes, instituições e chaves inventados. Chaves aceitas são terminadas em `@recomeca.demo` ou começam com `demo-`. Não insira CPF, telefone, e-mail ou chaves reais.

As senhas das contas demo são armazenadas com hash. Cada consulta e gravação é isolada pelo ID autenticado do usuário.

## Infraestrutura temporária
- Front-end: Render Static Site.
- API: Render Web Service gratuito.
- Armazenamento: memória temporária do processo da API.

O serviço gratuito pode dormir ou reiniciar. Quando isso acontecer, contas, destinatários, saldo e comprovantes temporários são apagados, e será necessário criar a conta novamente. Não é um banco de dados persistente.
