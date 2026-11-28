# Shell Host (`todo-shell`)

Aplicación anfitriona construida con **Lit 3** y compilada con **Vite**. Actúa como contenedor de composición en cliente para los microfrontends remotos.

## Contrato e Implementación

1. **Stack UI:** **Lit 3** (`LitElement` con Shadow DOM y proyección mediante `<slot>` nativos).
2. **Configuración externa en runtime:** Consulta `./config.json` y `./registry.json` con `cache: 'no-store'`, manteniendo cero endpoints fijos en el código fuente.
3. **Carga dinámica:** Importa cada microfrontend mediante `await import(mfe.url)`, instancia su Custom Element (`<todo-editor>`, `<todo-viewer>`) e inyecta el atributo `api-url` normalizado.
4. **Tolerancia a fallos:** Ejecuta las cargas con `Promise.allSettled`; si un origen remoto falla, aísla el error en su zona con opción de reintento sin degradar el resto de la aplicación.
5. **Trazabilidad de versiones:** Inspecciona dinámicamente `version` y `framework` de cada Custom Element registrado para reflejar despliegues independientes en el pie de página.

## Desarrollo Local

```bash
cd shell
npm install
npm run dev     # http://localhost:3000
npm run build   # Genera artefactos en dist/
```

## Despliegue en AWS (S3 Privado + CloudFront OAC)

```powershell
.\aws\deploy-piece.ps1 -Piece shell -Bucket mfe-shell-diego-097420771954 -DistributionId E30FS10AULXR95
```
