# Microfrontend Viewer (`todo-viewer`)

Microfrontend de consultas (lectura y auditoría) construido con **Vue 3** (`defineCustomElement`) y compilado con **Vite** como módulo ES autónomo (`dist/todo-viewer.js`).

## Contrato e Integración Técnica

1. **Custom Element (`<todo-viewer>`):** Construido con `defineCustomElement` sobre el componente `src/TodoViewer.ce.vue`, con registro protegido en `customElements`.
2. **Aislamiento en Shadow DOM:** Los estilos del componente `.ce.vue` se inyectan directamente en el `shadowRoot`, garantizando encapsulación completa.
3. **Atributo reactivo:** Mapea automáticamente el atributo HTML `api-url` hacia la propiedad reactiva `apiUrl`.
4. **Operaciones REST (Consultas):**
   - `GET {apiUrl}` → Listado general con manejo explícito de estados de carga, vacío y error.
   - `GET {apiUrl}/{id}` → Consulta de detalle individual al seleccionar un registro.
   - `GET {apiUrl}/{id}/history` → Línea de tiempo de eventos de auditoría provenientes del flujo asíncrono `SNS → SQS → Lambda`.
5. **Mensajería por Eventos y Limpieza:**
   - **Emite:** `todo:selected` en `window`.
   - **Escucha:** `todo:created`, `todo:updated` y `todo:deleted` para sincronizar vistas automáticamente.
   - **Desmontaje (`disconnectedCallback`):** Remueve todos los listeners de `window` y temporizadores en `onUnmounted`.

## Desarrollo Local

```bash
cd mfe-viewer
npm install
npm run dev     # Arnés de desarrollo aislado en http://localhost:3002
npm run build   # Genera dist/todo-viewer.js + chunks con hash en dist/assets/
```

## Despliegue Independiente en AWS

```powershell
.\aws\deploy-piece.ps1 -Piece mfe-viewer -Bucket mfe-viewer-diego-097420771954 -DistributionId E2M13K13MU3W01
```
