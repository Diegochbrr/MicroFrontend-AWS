# Plataforma de Microfrontends Serverless sobre AWS · Documento de Arquitectura

* **Equipo de Ingeniería:** Diego · Keidys Salguedo · Juan Figueroa
* **Entorno:** Producción (`us-east-1`) · **AWS Account:** `097420771954`

---

## 1. Propiedad de Servicios e Inventario de Infraestructura

| Responsable / Owner | Servicio / Dominio | Stack UI | Origen S3 Privado (OAC) | ID CloudFront | Endpoint HTTPS |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Diego** *(Platform & Core API)* | **Shell Host (`<todo-shell>`)** e Infraestructura API | **Lit 3** | `mfe-shell-diego-097420771954` | `E30FS10AULXR95` | `https://d3ux6fvc8bb310.cloudfront.net` |
| **Keidys Salguedo** *(Command MFE Owner)* | **MFE Editor (`<todo-editor>`)** (`POST`, `PUT`, `DELETE`) | **React 18** | `mfe-editor-diego-097420771954` | `EYJ7PPX0QGPGQ` | `https://d2jb7ohgikzv1x.cloudfront.net/todo-editor.js` |
| **Juan Figueroa** *(Query MFE Owner)* | **MFE Viewer (`<todo-viewer>`)** (`GET`, detalle y auditoría) | **Vue 3** | `mfe-viewer-diego-097420771954` | `E2M13K13MU3W01` | `https://d377exbuw04wgy.cloudfront.net/todo-viewer.js` |

* **Endpoint API REST y Bus de Eventos:** `https://dkm0bu8gqk.execute-api.us-east-1.amazonaws.com/dev/todos`
  *(Amazon API Gateway + AWS Lambda `nodejs20.x` + Amazon DynamoDB + SNS + SQS con DLQ).*

---

## 2. Arquitectura de Distribución y Flujo Operativo

```mermaid
flowchart TD
    Browser["Cliente Web (HTTPS / HTTP2)"]

    CF_A["CloudFront E30FS10AULXR95 (d3ux6fvc8bb310.cloudfront.net)"]
    CF_B["CloudFront EYJ7PPX0QGPGQ + CORS (d2jb7ohgikzv1x.cloudfront.net)"]
    CF_C["CloudFront E2M13K13MU3W01 + CORS (d377exbuw04wgy.cloudfront.net)"]

    S3_A["S3 Privado: mfe-shell-diego-097420771954 (Lit 3)"]
    S3_B["S3 Privado: mfe-editor-diego-097420771954 (React 18)"]
    S3_C["S3 Privado: mfe-viewer-diego-097420771954 (Vue 3)"]

    API["API Gateway /dev/todos -> Lambda -> DynamoDB + SNS -> SQS -> Audit Lambda"]

    Browser -->|"1. GET index.html, config.json, registry.json"| CF_A
    Browser -->|"2. import() dinámico ES Module"| CF_B
    Browser -->|"2. import() dinámico ES Module"| CF_C

    CF_A -->|"OAC SigV4"| S3_A
    CF_B -->|"OAC SigV4"| S3_B
    CF_C -->|"OAC SigV4"| S3_C

    Browser -->|"3. POST / PUT / DELETE"| API
    Browser -->|"3. GET /todos y /history"| API
```

---

## 3. Decisiones Tecnológicas y Contrato de Integración

1. **Shell Host en Lit 3 (`shell/`):** Seleccionado por su huella mínima (~9 KB gzip) y alineación directa con Web Components. Resuelve la topología en tiempo de ejecución consultando `./config.json` y `./registry.json` sin acoplar endpoints en código, ejecuta la carga paralela mediante `Promise.allSettled` para tolerancia a fallos parciales e inspecciona dinámicamente los metadatos de versión en el pie del sistema.
2. **MFE de Comandos en React 18 (`mfe-editor/`):** Responsable exclusivo de las mutaciones (CQRS de escritura). Se encapsuló dentro de `TodoEditorElement` sobre un `ShadowRoot` abierto con estilos inyectados localmente, gestionando validaciones HTTP 400/404, confirmaciones transaccionales y desmontaje determinista (`root.unmount()` en `disconnectedCallback`).
3. **MFE de Consultas en Vue 3 (`mfe-viewer/`):** Responsable de las proyecciones de lectura y trazabilidad de auditoría. Implementado mediante `defineCustomElement` sobre `.ce.vue` con aislamiento nativo en Shadow DOM y sincronización automática frente a los eventos de dominio `todo:created`, `todo:updated` y `todo:deleted`.

---

## 4. Desafíos Técnicos en Producción y Soluciones Aplicadas

### 4.1. Políticas CORS y tipado MIME en importación dinámica entre orígenes CloudFront con OAC
* **Contexto:** La ejecución de `import()` hacia dominios CloudFront independientes exige cabeceras `Access-Control-Allow-Origin` y `Content-Type: text/javascript`. Con buckets S3 privados detrás de OAC, S3 omite cabeceras CORS si la capa CDN no las inyecta.
* **Resolución:** Se aprovisionó en CloudFormation una política `AWS::CloudFront::ResponseHeadersPolicy` dedicada en las distribuciones remotas y se estandarizó la asignación explícita de `text/javascript; charset=utf-8` en S3.

### 4.2. Empaquetado autónomo ES Module y encapsulación estricta entre múltiples runtimes
* **Contexto:** Al compilar librerías de interfaz en modo ES Module con Vite (`build.lib`), `process.env.NODE_ENV` permanece sin evaluar, causando errores en el navegador, y extraer hojas CSS externas rompe la portabilidad del módulo.
* **Resolución:** Se fijaron reemplazos estáticos de entorno de producción en tiempo de compilación y se empaquetaron los estilos dentro de cada módulo JS para inyectarlos directamente en el `shadowRoot`.

### 4.3. Caché inmutable en CDN frente a despliegues continuos independientes
* **Contexto:** Aplicar caché de larga duración a todos los artefactos impedía propagar nuevas versiones de un microfrontend sin alterar su ruta en `registry.json`.
* **Resolución:** Se diseñó una partición en dos capas: un cargador raíz ligero (`todo-editor.js`, con `Cache-Control: no-cache, max-age=0, must-revalidate`) que referencia internamente chunks inmutables con hash (`assets/editor-[hash].js`, con `max-age=31536000, immutable`), respaldado por una `CachePolicy` en CloudFront gobernada por cabeceras de origen.
