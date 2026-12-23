# recomeça — Conta digital demonstrativa

PWA de demonstração com identidade azul-escuro, ciano e branco.

## Recursos
- Cadastro e login de contas demonstrativas individuais
- Destinatários Pix fictícios privados por usuário
- Busca de destinatários por chave de teste
- Confirmação com PIN de demonstração `0000`
- Registro de simulações e comprovante sem valor financeiro
- Notificação no dispositivo quando a permissão estiver ativa
- Portfólio de serviços

## Segurança e limites
Este projeto não é uma instituição financeira, não se conecta ao sistema Pix, não movimenta dinheiro real e não emite comprovante bancário. Use somente nomes, instituições e chaves inventados. Chaves aceitas são terminadas em `@recomeca.demo` ou começam com `demo-`. Não insira CPF, telefone, e-mail ou chaves reais.

As senhas das contas demo são armazenadas com hash. Cada consulta e gravação de destinatários é filtrada pelo ID autenticado do usuário.

## Infraestrutura de demonstração
- Front-end: Render Static Site.
- API: Render Web Service gratuito.
- Banco: Render PostgreSQL gratuito.

**Atenção:** o PostgreSQL gratuito criado para esta demonstração expira em 30 dias (22/01/2027). Os dados podem ser perdidos ao expirar ou suspender o banco. O serviço gratuito também pode dormir após inatividade.
