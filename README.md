# Laudário — Sistema de Laudos Médicos (MVP)

Aplicação web em Next.js + TypeScript + Prisma + PostgreSQL para emissão rápida e padronizada de laudos de ultrassonografia.

## Funcionalidades do MVP

- **Autenticação e perfis** (`ADMIN`, `DOCTOR`, `TYPIST`) com sessão em cookie `HttpOnly` (JWT HS256).
- **Cadastro de pacientes** com validação de CPF e controle de acesso.
- **Editor split-screen**: formulário dinâmico gerado a partir do `schema_json` à esquerda e prévia do laudo em tempo real à direita.
- **4 modelos de ultrassonografia**: Tireoide (com ACR TI-RADS), Abdome Total, Mamas (com sugestão BI-RADS) e Obstétrico 2º/3º trimestre (com Hadlock e DUM/DPP).
- **Motor de cálculos determinísticos** compartilhado entre frontend e backend, com validação de unidades (`warnIfGreaterThan` / `warnIfLessThan`) e testes unitários em Vitest.
- **Finalização imutável**: recálculo no servidor, snapshot de HTML/conclusão/template, hash **SHA-256**, **QR Code** de validação e geração de **PDF** via Playwright em armazenamento privado.
- **Retificações / adendos**: preserva integralmente o histórico original em `report_amendments`.
- **Validação pública (`/validar`)** compatível com LGPD (exige segundo fator: data de nascimento ou 4 últimos dígitos do CPF).
- **Logs de auditoria** (`/auditoria`, apenas `ADMIN`).

## Como rodar localmente

1. **Subir o PostgreSQL (Docker):**
   ```bash
   docker compose up -d
   ```

2. **Configurar variáveis de ambiente:**
   Copie `.env.example` para `.env` (já criado em desenvolvimento) e ajuste `DATABASE_URL` e `SESSION_SECRET`.

3. **Aplicar o schema no banco e rodar o seed:**
   ```bash
   npm run db:push
   npm run db:seed
   ```

4. **Iniciar a aplicação:**
   ```bash
   npm run dev
   ```

### Usuários criados pelo seed

| Perfil | E-mail | Senha |
| --- | --- | --- |
| Administrador | `admin@laudos.local` | `admin123` |
| Médico | `medico@laudos.local` | `medico123` |
| Digitador(a) | `digitadora@laudos.local` | `digitadora123` |

## Testes

```bash
npm test
```
