import { defineCustomElement } from 'vue';
import TodoViewerSfc from './TodoViewer.ce.vue';

export const version = typeof __MFE_VERSION__ !== 'undefined' ? __MFE_VERSION__ : '1.0.0';
export const framework = 'Vue 3';

const BaseTodoViewerElement = defineCustomElement(TodoViewerSfc);

export class TodoViewerElement extends BaseTodoViewerElement {
  static version = version;
  static framework = framework;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('data-version', version);
  }
}

if (!customElements.get('todo-viewer')) {
  customElements.define('todo-viewer', TodoViewerElement);
}
