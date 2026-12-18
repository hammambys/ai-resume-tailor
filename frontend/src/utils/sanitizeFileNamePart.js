const sanitizeFileNamePart = (value) => String(value || '')
  .trim()
  .replace(/[<>:"/\\|?*]/g, '')
  .split('')
  .filter((character) => character.charCodeAt(0) >= 32)
  .join('')
  .replace(/\s+/g, '_')
  .replace(/^\.+|\.+$/g, '');

export default sanitizeFileNamePart;
