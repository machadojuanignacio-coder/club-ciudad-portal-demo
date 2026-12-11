export const legacyBase = 'https://clubciudad.miclub.info/';
export const official = {
  inicio: 'index.php',
  cuenta: 'ctacte.php',
  comprobantes: 'recibos.php',
  pagos: 'consulta_pagos_online.php',
  actividades: 'productos.php',
  inscripciones: 'servicios.php',
  turnos: 'turnos.php',
  noticias: 'additional6.php',
  perfil: 'user.php',
  clave: 'clave.php',
  avisos: 'notificaciones.php',
  debito: 'debito.php'
};

export const members = [
  {id:'ana', name:'Ana Torres', category:'Socia activa', number:'DEMO-1042'},
  {id:'leo', name:'Leo Torres', category:'Socio juvenil', number:'DEMO-1043'}
];
export const activities = [
  {id:'tenis', title:'Tenis recreativo', category:'Raqueta', schedule:'Martes y jueves · 18:30', fee:16000},
  {id:'natacion', title:'Natación', category:'Pileta', schedule:'Lunes y miércoles · 17:00', fee:19500},
  {id:'voley', title:'Vóley formativo', category:'Equipo', schedule:'Martes y viernes · 17:30', fee:13800},
  {id:'preparacion', title:'Preparación física', category:'Entrenamiento', schedule:'Lunes y jueves · 19:00', fee:15000}
];
export const news = [
  {id:'temporada', category:'Actividades', title:'Inscripciones para la próxima temporada', summary:'Consultá la oferta deportiva y los horarios de cada actividad.', body:'En Actividades podés consultar disciplinas y horarios. Revisá las inscripciones ya registradas en la cuenta de cada integrante.'},
  {id:'turnos', category:'Servicios', title:'Turnos de cancha desde el portal', summary:'Revisá la disponibilidad y organizá tus reservas.', body:'Los turnos se pueden consultar por instalación. Al confirmar una reserva, queda disponible en Mis turnos para consultar, cancelar o agregar al calendario.'},
  {id:'contacto', category:'Club', title:'Atención a socios', summary:'Canales para consultas sobre el club y tu cuenta.', body:'La información de contacto del club se puede consultar en el sitio institucional.'}
];
export const notices = [
  {id:'cuota', title:'Cuotas y vencimientos', detail:'Revisá los vencimientos asociados a esta cuenta.', route:'cuenta'},
  {id:'temporada', title:'Novedades de actividades', detail:'Consultá la oferta del club y los horarios de ejemplo.', route:'noticias/temporada'}
];
