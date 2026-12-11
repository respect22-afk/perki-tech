export function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

export function heading(value) {
  return escapeHTML(value
    .replace(/(?<!\S)([авикосу]|без|во|для|до|за|из|ко|на|не|но|об|от|по|со) (?=\S)/giu, '$1\u00a0')
    .replace(/(?<=\d) (?=\d{3}\b)/g, '\u00a0')
    .replace(/(?<=\p{L})-(?=\p{L})/gu, '\u2011'));
}
