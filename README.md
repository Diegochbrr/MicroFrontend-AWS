# Plataforma de Microfrontends Serverless en AWS

Aplicación de gestión de tareas distribuida bajo una arquitectura de **Microfrontends independientes** y un backend serverless orientado a eventos sobre AWS (`Amazon CloudFront + S3 OAC + API Gateway + Lambda + DynamoDB + SNS + SQS`).

## Endpoints en Producción (`us-east-1`)

* **Aplicación Web (Shell Host):** https://d3ux6fvc8bb310.cloudfront.net
* **MFE Editor (`todo-editor.js`):** https://d2jb7ohgikzv1x.cloudfront.net/todo-editor.js
* **MFE Viewer (`todo-viewer.js`):** https://d377exbuw04wgy.cloudfront.net/todo-viewer.js
* **API REST (`/todos`):** https://dkm0bu8gqk.execute-api.us-east-1.amazonaws.com/dev/todos

## Arquitectura del Repositorio

| Directorio | Servicio | Stack Tecnológico | Origen S3 (OAC) | CloudFront ID |
| :--- | :--- | :--- | :--- | :--- |
| [`shell/`](./shell) | Shell Host (`<todo-shell>`) | **Lit 3** + Vite | `mfe-shell-diego-097420771954` | `E30FS10AULXR95` |
| [`mfe-editor/`](./mfe-editor) | Comandos (`<todo-editor>`) | **React 18** + Shadow DOM | `mfe-editor-diego-097420771954` | `EYJ7PPX0QGPGQ` |
| [`mfe-viewer/`](./mfe-viewer) | Consultas (`<todo-viewer>`) | **Vue 3** (`defineCustomElement`) | `mfe-viewer-diego-097420771954` | `E2M13K13MU3W01` |
| [`backend/`](./backend) | API REST + Auditoría Eventos | **AWS SAM** (`nodejs20.x`) | Stack `todo-mfe-backend` | — |
| [`aws/`](./aws) | Infraestructura CDN / S3 | **CloudFormation** + Scripts CLI | Stack `todo-mfe-cloudfront` | — |
| [`mock-api/`](./mock-api) | Entorno Multiorigen Local | **Node.js HTTP** | — | — |

Consulta el detalle arquitectónico completo en [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

---

## Ejecución en Entorno Local

```powershell
npm run install:all
npm run build:all
npm run start:local-cluster
```

Levanta el clúster local multiorigen en `http://localhost:3000` (Shell), `3001` (Editor), `3002` (Viewer) y `4000` (Mock API).

---

## Despliegue en AWS

* **Aprovisionamiento e implementación completa (Backend SAM + 3 Buckets S3 + 3 Distribuciones CloudFront OAC):**
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\aws\deploy-all-single-account.ps1
  ```

* **Despliegue continuo independiente de un solo microfrontend:**
  ```powershell
  .\aws\deploy-piece.ps1 -Piece mfe-editor -Bucket mfe-editor-diego-097420771954 -DistributionId EYJ7PPX0QGPGQ
  ```
