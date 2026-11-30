// ============================================================
// VALIDACIONES EN TIEMPO REAL — Wiros Servidores E.I.R.L.
// ============================================================

export const validarDNI = (valor) => {
  if (!valor) return 'El DNI es requerido';
  if (!/^\d+$/.test(valor)) return 'El DNI solo debe contener números';
  if (valor.length !== 8) return `DNI debe tener 8 dígitos (${valor.length} ingresados)`;
  return '';
};

export const validarRUC = (valor) => {
  if (!valor) return 'El RUC es requerido';
  if (!/^\d+$/.test(valor)) return 'El RUC solo debe contener números';
  if (valor.length !== 11) return `RUC debe tener 11 dígitos (${valor.length} ingresados)`;
  return '';
};

export const validarTelefono = (valor) => {
  if (!valor) return '';
  if (!/^\d+$/.test(valor)) return 'El teléfono solo debe contener números';
  if (valor[0] !== '9') return 'El teléfono debe empezar con 9';
  if (valor.length !== 9) return `Teléfono debe tener 9 dígitos (${valor.length} ingresados)`;
  return '';
};

export const validarEmail = (valor) => {
  if (!valor) return 'El email es requerido';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) return 'Ingresa un email válido (ej: nombre@dominio.com)';
  return '';
};

export const validarNombre = (valor, campo = 'Este campo') => {
  if (!valor) return `${campo} es requerido`;
  if (!/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/.test(valor)) return `${campo} solo debe contener letras`;
  if (valor.length < 2) return `${campo} debe tener al menos 2 caracteres`;
  return '';
};

export const validarPassword = (valor) => {
  if (!valor) return 'La contraseña es requerida';
  if (valor.length < 6) return 'La contraseña debe tener al menos 6 caracteres';
  return '';
};

export const validarRazonSocial = (valor) => {
  if (!valor) return 'La razón social es requerida';
  if (valor.length < 3) return 'La razón social debe tener al menos 3 caracteres';
  return '';
};

export const soloLetras = (e, setError) => {
  if (!/[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/.test(e.key) &&
      e.key !== 'Backspace' && e.key !== 'Delete' && e.key !== 'Tab') {
    e.preventDefault();
    if (setError) setError('Solo se permiten letras — números no permitidos');
    setTimeout(() => { if (setError) setError(''); }, 2000);
  }
};

export const soloNumeros = (e, setError) => {
  if (!/[0-9]/.test(e.key) &&
      e.key !== 'Backspace' && e.key !== 'Delete' && e.key !== 'Tab') {
    e.preventDefault();
    if (setError) setError('Solo se permiten números — letras no permitidas');
    setTimeout(() => { if (setError) setError(''); }, 2000);
  }
};