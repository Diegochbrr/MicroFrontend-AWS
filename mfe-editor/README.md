# Microfrontend Editor (`todo-editor`)

Microfrontend de comandos (escritura) construido con **React 18** y empaquetado con **Vite** como módulo ES autónomo (`dist/todo-editor.js`).

## Contrato e Integración Técnica

1. **Custom Element (`<todo-editor>`):** `TodoEditorElement extends HTMLElement` encapsula la aplicación React y se registra de forma idempotente en `customElements`.
2. **Aislamiento en Shadow DOM:** Crea un `shadowRoot` abierto, inyecta localmente su hoja de estilos y monta la raíz de React (`createRoot`) dentro del Shadow Root para evitar colisiones CSS.
3. **Atributo reactivo:** Observa `api-url` mediante `observedAttributes` y actualiza el árbol de componentes ante cambios.
4. **Operaciones REST (Comandos):**
   - `POST {apiUrl}` → Creación de tareas con validación de entrada y control de respuestas `400`.
   - `PUT {apiUrl}/{id}` → Edición de título y estado de completitud con control de `400` y `404`.
   - `DELETE {apiUrl}/{id}` → Eliminación con confirmación integrada y manejo de `404`.
5. **Mensajería por Eventos y Limpieza:**
   - **Escucha:** `todo:selected` en `window`.
   - **Emite:** `todo:created`, `todo:updated` y `todo:deleted` en `window`.
   - **Desmontaje (`disconnectedCallback`):** Ejecuta `this._root.unmount()`, liberando los listeners registrados en `useEffect`.

## Desarrollo Local

```bash
cd mfe-editor
npm install
npm run dev     # Arnés de desarrollo aislado en http://localhost:3001
npm run build   # Genera dist/todo-editor.js + chunks con hash en dist/assets/
```

## Despliegue Independiente en AWS

```powershell
.\aws\deploy-piece.ps1 -Piece mfe-editor -Bucket mfe-editor-diego-097420771954 -DistributionId EYJ7PPX0QGPGQ
```
