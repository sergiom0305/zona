import express from 'express';
import cors from 'cors';
import XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import { fileURLToPath } from 'url';
import {
  createProfileSession,
  createProduct,
  createRequest,
  deleteProduct,
  getProductById,
  getProducts,
  getProfileSession,
  getRequestsByEmployee,
  updateProduct,
} from './database.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envFilePath = path.join(__dirname, '.env');
if (fs.existsSync(envFilePath)) {
  process.loadEnvFile(envFilePath);
}

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const productImagesPath = process.env.PRODUCT_IMAGES_PATH
  || path.join(__dirname, 'data', 'product-images');
const adminSessions = new Map();
const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const PROFILE_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;

const initialProducts = [
  { id: 'cocina-microondas', name: 'Microondas digital 30 L', category: 'Cocina', price: 449900, description: 'Microondas con controles digitales para calentar y preparar comidas.', details: ['Capacidad: 30 litros', '10 niveles de potencia', 'Menús automáticos'] },
  { id: 'cocina-licuadora', name: 'Licuadora de vaso 1,5 L', category: 'Cocina', price: 189900, description: 'Licuadora práctica para preparar bebidas, salsas y mezclas.', details: ['Vaso: 1,5 litros', '2 velocidades y pulso', 'Cuchillas de acero'] },
  { id: 'cocina-freidora-aire', name: 'Freidora de aire 4 L', category: 'Cocina', price: 429900, description: 'Freidora de aire para cocinar porciones familiares con poco aceite.', details: ['Capacidad: 4 litros', 'Temporizador ajustable', 'Control de temperatura'] },
  { id: 'cocina-cafetera', name: 'Cafetera de goteo', category: 'Cocina', price: 159900, description: 'Cafetera programable para preparar café de forma sencilla.', details: ['Jarra: 12 tazas', 'Filtro reutilizable', 'Función antigoteo'] },
  { id: 'cocina-horno', name: 'Horno tostador eléctrico', category: 'Cocina', price: 379900, description: 'Horno compacto para hornear, tostar y gratinar alimentos.', details: ['Capacidad: 45 litros', 'Temporizador de 60 minutos', 'Bandeja y parrilla incluidas'] },
  { id: 'lavado-lavadora-superior', name: 'Lavadora de carga superior', category: 'Lavado', price: 1299900, description: 'Lavadora automática con ciclos para el cuidado diario de la ropa.', details: ['Capacidad: 18 kg', '8 ciclos de lavado', 'Tapa de cierre suave'] },
  { id: 'lavado-lavadora-frontal', name: 'Lavadora de carga frontal', category: 'Lavado', price: 1799900, description: 'Lavadora frontal con programas para diferentes tipos de prendas.', details: ['Capacidad: 12 kg', 'Motor de bajo consumo', 'Bloqueo para niños'] },
  { id: 'lavado-secadora', name: 'Secadora eléctrica', category: 'Lavado', price: 1699900, description: 'Secadora con ciclos de temperatura para secar la ropa en casa.', details: ['Capacidad: 10 kg', '4 niveles de temperatura', 'Filtro atrapa pelusas'] },
  { id: 'lavado-centro', name: 'Centro de lavado compacto', category: 'Lavado', price: 1999900, description: 'Solución compacta que integra lavadora y secadora para espacios reducidos.', details: ['Carga superior', 'Ciclos automáticos', 'Diseño vertical'] },
  { id: 'lavado-portatil', name: 'Lavadora portátil', category: 'Lavado', price: 499900, description: 'Lavadora portátil para cargas pequeñas y espacios compactos.', details: ['Capacidad: 6 kg', 'Dos programas de lavado', 'Fácil de trasladar'] },
  { id: 'refrigeracion-nevera-actual', name: 'Nevera doméstica', category: 'Refrigeración', price: 1600000, description: 'Nevera para conservar alimentos y bebidas en el hogar.', details: ['Diseño de uso doméstico'] },
  { id: 'refrigeracion-no-frost', name: 'Nevera No Frost 300 L', category: 'Refrigeración', price: 1899900, description: 'Nevera de dos puertas con sistema de enfriamiento No Frost.', details: ['Capacidad: 300 litros', 'Sistema No Frost', 'Control de temperatura'] },
  { id: 'refrigeracion-ejecutiva', name: 'Nevera ejecutiva 90 L', category: 'Refrigeración', price: 799900, description: 'Nevera compacta para habitaciones, estudios u oficinas.', details: ['Capacidad: 90 litros', 'Congelador interno', 'Bajo nivel de ruido'] },
  { id: 'refrigeracion-congelador-horizontal', name: 'Congelador horizontal 200 L', category: 'Refrigeración', price: 1199900, description: 'Congelador horizontal para almacenar alimentos por más tiempo.', details: ['Capacidad: 200 litros', 'Canasta removible', 'Control de temperatura'] },
  { id: 'refrigeracion-congelador-vertical', name: 'Congelador vertical 150 L', category: 'Refrigeración', price: 1499900, description: 'Congelador vertical con compartimientos para organizar alimentos.', details: ['Capacidad: 150 litros', '5 compartimientos', 'Puerta reversible'] },
  { id: 'clima-ventilador-pedestal', name: 'Ventilador de pedestal', category: 'Climatización', price: 229900, description: 'Ventilador oscilante para refrescar diferentes espacios del hogar.', details: ['Diámetro: 18 pulgadas', '3 velocidades', 'Altura ajustable'] },
  { id: 'clima-ventilador-torre', name: 'Ventilador de torre', category: 'Climatización', price: 349900, description: 'Ventilador de torre con diseño compacto para uso en interiores.', details: ['3 velocidades', 'Oscilación automática', 'Temporizador'] },
  { id: 'clima-aire-acondicionado', name: 'Aire acondicionado 9.000 BTU', category: 'Climatización', price: 1799900, description: 'Aire acondicionado para climatizar espacios residenciales pequeños.', details: ['Capacidad: 9.000 BTU', 'Modo frío y ventilación', 'Control remoto'] },
  { id: 'clima-calefactor', name: 'Calefactor eléctrico', category: 'Climatización', price: 259900, description: 'Calefactor portátil con niveles de potencia para espacios interiores.', details: ['2 niveles de potencia', 'Protección contra sobrecalentamiento', 'Termostato ajustable'] },
  { id: 'clima-purificador', name: 'Purificador de aire', category: 'Climatización', price: 599900, description: 'Purificador compacto con filtro para uso en habitaciones y salas.', details: ['Filtro de varias capas', '3 velocidades', 'Indicador de cambio de filtro'] },
  { id: 'entretenimiento-tv-43', name: 'Televisor Smart 43 pulgadas', category: 'Entretenimiento', price: 1299900, description: 'Televisor inteligente para disfrutar películas, series y aplicaciones.', details: ['Pantalla: 43 pulgadas', 'Resolución: Full HD', 'Conectividad Wi-Fi'] },
  { id: 'entretenimiento-tv-55', name: 'Televisor Smart 55 pulgadas', category: 'Entretenimiento', price: 1899900, description: 'Televisor inteligente de gran formato para el entretenimiento en casa.', details: ['Pantalla: 55 pulgadas', 'Resolución: 4K UHD', 'Conectividad Wi-Fi'] },
  { id: 'entretenimiento-barra-sonido', name: 'Barra de sonido', category: 'Entretenimiento', price: 499900, description: 'Barra de sonido compacta para mejorar el audio del televisor.', details: ['Conexión Bluetooth', 'Entrada óptica', 'Control remoto'] },
  { id: 'entretenimiento-parlante', name: 'Parlante Bluetooth portátil', category: 'Entretenimiento', price: 199900, description: 'Parlante inalámbrico portátil para escuchar música en distintos espacios.', details: ['Conexión Bluetooth', 'Batería recargable', 'Entrada auxiliar'] },
  { id: 'entretenimiento-proyector', name: 'Proyector para el hogar', category: 'Entretenimiento', price: 999900, description: 'Proyector compacto para disfrutar contenido en pantalla grande.', details: ['Resolución HD', 'Entradas HDMI y USB', 'Altavoz integrado'] },
];

// Middleware
app.use(cors());
app.use(express.json({ limit: '8mb' }));
app.use('/product-images', express.static(productImagesPath, { fallthrough: false, index: false }));

const validateProduct = (input) => {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const category = typeof input?.category === 'string' ? input.category.trim() : '';
  const description = typeof input?.description === 'string' ? input.description.trim() : '';
  const price = Number(input?.price);
  const details = Array.isArray(input?.details)
    ? input.details.filter((detail) => typeof detail === 'string').map((detail) => detail.trim()).filter(Boolean)
    : null;

  if (!name || name.length > 100 || !category || category.length > 50) {
    return { error: 'El nombre (máx. 100 caracteres) y la categoría (máx. 50) son obligatorios' };
  }
  if (!description || description.length > 500) {
    return { error: 'La descripción es obligatoria y no puede superar 500 caracteres' };
  }
  if (!Number.isSafeInteger(price) || price <= 0) {
    return { error: 'El precio debe ser un número entero mayor que cero' };
  }
  if (!details || details.length > 20 || details.some((detail) => detail.length > 100)) {
    return { error: 'Los detalles deben ser una lista de hasta 20 textos (máx. 100 caracteres cada uno)' };
  }

  return { product: { name, category, price, description, details } };
};

class ProductImageError extends Error {}

const saveProductImage = (imageData) => {
  if (!imageData) return null;
  if (typeof imageData !== 'string') {
    throw new ProductImageError('La imagen debe ser JPG, PNG o WebP');
  }

  const match = imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw new ProductImageError('La imagen debe ser JPG, PNG o WebP');

  const [, mimeType, encodedImage] = match;
  const image = Buffer.from(encodedImage, 'base64');
  if (image.length === 0 || image.length > MAX_PRODUCT_IMAGE_BYTES) {
    throw new ProductImageError('La imagen debe tener un tamaño máximo de 5 MB');
  }

  const imageTypes = {
    'image/jpeg': {
      extension: 'jpg',
      matches: image.length >= 3 && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff,
    },
    'image/png': {
      extension: 'png',
      matches: image.length >= 8 && image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    },
    'image/webp': {
      extension: 'webp',
      matches: image.length >= 12 && image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP',
    },
  };
  const imageType = imageTypes[mimeType];
  if (!imageType?.matches) {
    throw new ProductImageError('El contenido del archivo no coincide con su formato de imagen');
  }

  fs.mkdirSync(productImagesPath, { recursive: true });
  const fileName = `${randomUUID()}.${imageType.extension}`;
  fs.writeFileSync(path.join(productImagesPath, fileName), image, { flag: 'wx' });
  return `/product-images/${fileName}`;
};

const deleteProductImage = (imagePath) => {
  if (!imagePath || !imagePath.startsWith('/product-images/')) return;
  const fileName = path.basename(imagePath);
  const fullPath = path.join(productImagesPath, fileName);
  if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
};

const sameSecret = (candidate, expected) => {
  const candidateHash = createHash('sha256').update(candidate).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
};

const requireAdmin = (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  const expiresAt = adminSessions.get(token);
  if (!expiresAt || expiresAt <= Date.now()) {
    if (token) adminSessions.delete(token);
    return res.status(401).json({ mensaje: 'La sesión de administrador no es válida o expiró' });
  }

  return next();
};

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

const requireProfile = async (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    return res.status(401).json({ mensaje: 'La sesión no es válida o expiró' });
  }

  try {
    const cedula = await getProfileSession(hashToken(token));
    if (!cedula) {
      return res.status(401).json({ mensaje: 'La sesión no es válida o expiró' });
    }
    req.employeeCedula = cedula;
    return next();
  } catch (error) {
    console.error('Error al validar la sesión:', error);
    return res.status(500).json({ mensaje: 'No se pudo validar la sesión' });
  }
};

// Función para convertir número serial de Excel a fecha
const excelDateToJSDate = (excelDate) => {
  // Si es un número, convertir desde número serial de Excel
  if (typeof excelDate === 'number') {
    // Excel comienza a contar desde 1 enero 1900 como día 1
    // Fórmula correcta: fecha = baseDate + (excelDate - 1) días
    const baseDate = new Date(1900, 0, 1); // 1 de enero de 1900
    const millisecondsPerDay = 24 * 60 * 60 * 1000;
    const date = new Date(baseDate.getTime() + (excelDate - 1) * millisecondsPerDay);
    return date;
  }
  
  // Si es texto, intentar parsear como fecha
  if (typeof excelDate === 'string') {
    return new Date(excelDate);
  }
  
  return new Date();
};

// Función para calcular antigüedad en meses
const calcularAntiguedadMeses = (fechaIngreso) => {
  const fecha = excelDateToJSDate(fechaIngreso);
  const hoy = new Date();
  
  let meses = (hoy.getFullYear() - fecha.getFullYear()) * 12;
  meses += hoy.getMonth() - fecha.getMonth();
  
  return meses;
};

const leerEmpleadosLocal = () => {
  try {
    const rutaExcel = path.join(__dirname, 'data', 'empleados.xlsx');
    
    if (!fs.existsSync(rutaExcel)) {
      console.error('Archivo Excel no encontrado en:', rutaExcel);
      return [];
    }
    
    // Opción cellDates: true para que XLSX convierta automáticamente fechas de Excel
    const workbook = XLSX.readFile(rutaExcel, { cellDates: true });
    const nombreHoja = workbook.SheetNames[0];
    const hoja = workbook.Sheets[nombreHoja];
    const datos = XLSX.utils.sheet_to_json(hoja);
    const rango = XLSX.utils.decode_range(hoja['!ref']);
    const encabezados = [];
    for (let column = rango.s.c; column <= rango.e.c; column += 1) {
      encabezados.push(hoja[XLSX.utils.encode_cell({ r: rango.s.r, c: column })]?.v);
    }
    const columnaFechaExpedicion = encabezados.findIndex(
      (header) => String(header || '').trim().toLowerCase() === 'fecha_expedicion'
    );

    if (columnaFechaExpedicion >= 0) {
      const encabezadoFecha = encabezados[columnaFechaExpedicion];
      datos.forEach((empleado, index) => {
        const celdaFecha = hoja[XLSX.utils.encode_cell({
          r: rango.s.r + index + 1,
          c: columnaFechaExpedicion
        })];
        if (typeof celdaFecha?.w === 'string') {
          empleado[encabezadoFecha] = celdaFecha.w;
        }
      });
    }
    
    return datos;
  } catch (error) {
    console.error('Error al leer el Excel:', error);
    return [];
  }
};

const obtenerTokenMicrosoft = async () => {
  const tenantId = process.env.MICROSOFT_TENANT_ID;
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  if (!tenantId || !clientId || !clientSecret) {
    throw new Error('Faltan las credenciales de Microsoft Graph');
  }

  const response = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        scope: 'https://graph.microsoft.com/.default',
        grant_type: 'client_credentials',
      }),
    }
  );
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || 'No se pudo autenticar con Microsoft Graph');
  }
  return data.access_token;
};

const leerEmpleadosGraph = async () => {
  const driveId = process.env.MICROSOFT_DRIVE_ID;
  const itemId = process.env.MICROSOFT_ITEM_ID;
  const worksheetName = process.env.MICROSOFT_WORKSHEET_NAME || 'Hoja1';
  if (!driveId || !itemId) {
    throw new Error('Faltan MICROSOFT_DRIVE_ID o MICROSOFT_ITEM_ID');
  }

  const accessToken = await obtenerTokenMicrosoft();
  const graphUrl = `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}`
    + `/items/${encodeURIComponent(itemId)}/workbook/worksheets/${encodeURIComponent(worksheetName)}`
    + '/usedRange(valuesOnly=true)';
  const response = await fetch(graphUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'No se pudo leer el Excel desde Microsoft Graph');
  }

  const values = data.values;
  if (!Array.isArray(values) || values.length < 2) return [];
  const headers = values[0].map((header) => String(header ?? '').trim());
  return values.slice(1).map((row) => Object.fromEntries(
    headers.map((header, index) => [header, row[index]])
  ));
};

const leerEmpleados = async () => (
  process.env.EMPLOYEE_SOURCE === 'graph'
    ? leerEmpleadosGraph()
    : leerEmpleadosLocal()
);

const fechaISOValida = (year, month, day) => {
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const normalizarFecha = (value) => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return fechaISOValida(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }

  if (typeof value === 'number') {
    const parsedDate = XLSX.SSF.parse_date_code(value);
    return parsedDate ? fechaISOValida(parsedDate.y, parsedDate.m, parsedDate.d) : null;
  }

  if (typeof value !== 'string') return null;

  const input = value.trim();
  let dateParts = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateParts) {
    return fechaISOValida(Number(dateParts[1]), Number(dateParts[2]), Number(dateParts[3]));
  }

  dateParts = input.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!dateParts) return null;

  return fechaISOValida(Number(dateParts[3]), Number(dateParts[2]), Number(dateParts[1]));
};

// Endpoint para validar cédula
app.post('/api/validar-cedula', async (req, res) => {
  try {
    const { cedula, fechaExpedicion } = req.body;
    
    if (typeof cedula !== 'string' || cedula.trim() === '') {
      return res.status(400).json({
        valido: false,
        mensaje: 'La cédula es requerida'
      });
    }
    
    const fechaExpedicionIngresada = normalizarFecha(fechaExpedicion);
    if (!fechaExpedicionIngresada) {
      return res.status(400).json({
        valido: false,
        mensaje: 'Ingresa una fecha de expedición válida'
      });
    }

    if (fechaExpedicionIngresada > normalizarFecha(new Date())) {
      return res.status(400).json({
        valido: false,
        mensaje: 'La fecha de expedición no puede ser futura'
      });
    }

    const empleados = await leerEmpleados();
    
    // Buscar el empleado por cédula - Normalizar nombres de columnas
    const empleado = empleados.find(emp => {
      // Obtener la cédula del empleado, probando diferentes formatos de columna
      const cedulaEmpleado = String(
        emp.Cédula || 
        emp.cedula || 
        emp.CEDULA ||
        emp['Cédula'] ||
        emp['cedula'] ||
        emp['CEDULA']
      ).trim();
      return cedulaEmpleado === cedula.trim();
    });
    
    if (!empleado) {
      return res.status(404).json({
        valido: false,
        mensaje: 'Cédula no encontrada en nuestros registros'
      });
    }

    const fechaExpedicionRegistrada = normalizarFecha(
      empleado.fecha_expedicion ||
      empleado['Fecha Expedición'] ||
      empleado['Fecha de Expedición'] ||
      empleado['fecha expedicion'] ||
      empleado['fecha de expedicion']
    );

    if (!fechaExpedicionRegistrada) {
      return res.status(503).json({
        valido: false,
        mensaje: 'La fecha de expedición aún no está configurada en los registros. Contacta al administrador.'
      });
    }

    if (fechaExpedicionRegistrada !== fechaExpedicionIngresada) {
      return res.status(401).json({
        valido: false,
        mensaje: 'La cédula y la fecha de expedición no coinciden'
      });
    }
    
    // Validar que no tenga préstamo activo
    const prestamoActivo = String(
      empleado['Préstamo Activo'] || 
      empleado['prestamo activo'] || 
      empleado['PRESTAMO ACTIVO'] ||
      empleado['Prestamo Activo'] ||
      empleado['prestamo_activo']
    ).toUpperCase().trim();
    
    if (prestamoActivo === 'SI') {
      return res.status(400).json({
        valido: false,
        mensaje: 'No puedes solicitar un préstamo, tienes un préstamo activo',
        empleado: {
          cedula: empleado.Cédula || empleado.cedula,
          nombre: empleado.Nombre || empleado.nombre,
          prestamoActivo: prestamoActivo
        }
      });
    }
    
    // Validar antigüedad (6 meses o más)
    const fechaIngreso = String(
      empleado['Fecha Ingreso'] || 
      empleado['fecha ingreso'] || 
      empleado['FECHA INGRESO'] ||
      empleado['Fecha ingreso'] ||
      empleado['fecha_ingreso']
    ).trim();
    
    const antiguedadMeses = calcularAntiguedadMeses(fechaIngreso);
    
    if (antiguedadMeses < 6) {
      return res.status(400).json({
        valido: false,
        mensaje: `Debes tener una antigüedad mínima de 6 meses. Tienes ${antiguedadMeses} meses`,
        empleado: {
          cedula: empleado.Cédula || empleado.cedula,
          nombre: empleado.Nombre || empleado.nombre,
          fechaIngreso: fechaIngreso,
          antiguedadMeses: antiguedadMeses
        }
      });
    }
    
    // Validar que esté activo
    const activo = String(
      empleado.Activo || 
      empleado.activo || 
      empleado.ACTIVO
    ).toUpperCase().trim();
    
    if (activo !== 'SI') {
      return res.status(400).json({
        valido: false,
        mensaje: 'No estás activo en nuestros registros',
        empleado: {
          cedula: empleado.Cédula || empleado.cedula,
          nombre: empleado.Nombre || empleado.nombre,
          activo: activo
        }
      });
    }
    
    const profileToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + PROFILE_SESSION_TTL_MS);
    await createProfileSession(
      String(empleado.Cédula || empleado.cedula),
      hashToken(profileToken),
      expiresAt
    );

    // Todas las validaciones pasaron
    return res.status(200).json({
      valido: true,
      mensaje: 'Validación exitosa. Procede a solicitar préstamo',
      token: profileToken,
      empleado: {
        cedula: empleado.Cédula || empleado.cedula,
        nombre: empleado.Nombre || empleado.nombre,
        fechaIngreso: fechaIngreso,
        antiguedadMeses: antiguedadMeses,
        activo: activo,
        prestamoActivo: prestamoActivo
      }
    });
    
  } catch (error) {
    console.error('Error en la validación:', error);
    return res.status(500).json({
      valido: false,
      mensaje: 'Error en el servidor'
    });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    return res.json(await getProducts());
  } catch (error) {
    console.error('Error al leer el catálogo:', error);
    return res.status(500).json({ mensaje: 'No se pudo cargar el catálogo de productos' });
  }
});

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  const configuredUsername = process.env.ADMIN_USERNAME;
  const configuredPassword = process.env.ADMIN_PASSWORD;

  if (!configuredUsername || !configuredPassword) {
    return res.status(503).json({ mensaje: 'Configura ADMIN_USERNAME y ADMIN_PASSWORD en el backend' });
  }
  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    !sameSecret(username, configuredUsername) ||
    !sameSecret(password, configuredPassword)
  ) {
    return res.status(401).json({ mensaje: 'Usuario o contraseña incorrectos' });
  }

  for (const [token, expiresAt] of adminSessions) {
    if (expiresAt <= Date.now()) adminSessions.delete(token);
  }

  const token = randomBytes(32).toString('hex');
  adminSessions.set(token, Date.now() + ADMIN_SESSION_TTL_MS);
  return res.json({ token });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  const token = req.get('authorization').slice(7);
  adminSessions.delete(token);
  return res.status(204).end();
});

app.post('/api/admin/products', requireAdmin, async (req, res) => {
  const validation = validateProduct(req.body);
  if (validation.error) return res.status(400).json({ mensaje: validation.error });

  let image = null;
  try {
    image = saveProductImage(req.body?.imageData);
    const product = { id: randomUUID(), ...validation.product, image };
    await createProduct(product);
    return res.status(201).json(product);
  } catch (error) {
    if (error instanceof ProductImageError) {
      return res.status(400).json({ mensaje: error.message });
    }
    if (image) deleteProductImage(image);
    console.error('Error al guardar el producto:', error);
    return res.status(500).json({ mensaje: 'No se pudo guardar el producto' });
  }
});

app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
  const validation = validateProduct(req.body);
  if (validation.error) return res.status(400).json({ mensaje: validation.error });

  let image = null;
  let newImageSaved = false;
  try {
    const currentProduct = await getProductById(req.params.id);
    if (!currentProduct) return res.status(404).json({ mensaje: 'El producto no existe' });

    if (req.body?.imageData) {
      image = saveProductImage(req.body.imageData);
      newImageSaved = true;
    } else {
      image = currentProduct.image;
    }
    const updatedProduct = { id: req.params.id, ...validation.product, image };
    await updateProduct(req.params.id, updatedProduct);
    if (req.body?.imageData && currentProduct.image) {
      deleteProductImage(currentProduct.image);
    }
    return res.json(updatedProduct);
  } catch (error) {
    if (error instanceof ProductImageError) {
      return res.status(400).json({ mensaje: error.message });
    }
    if (newImageSaved) deleteProductImage(image);
    console.error('Error al modificar el producto:', error);
    return res.status(500).json({ mensaje: 'No se pudo modificar el producto' });
  }
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  try {
    const product = await getProductById(req.params.id);
    if (!product) {
      return res.status(404).json({ mensaje: 'El producto no existe' });
    }

    await deleteProduct(req.params.id);
    deleteProductImage(product.image);
    return res.status(204).end();
  } catch (error) {
    console.error('Error al eliminar el producto:', error);
    return res.status(500).json({ mensaje: 'No se pudo eliminar el producto' });
  }
});

const calculateInstallment = (principal, months) => (
  principal * 0.02 / (1 - (1 + 0.02) ** -months)
);

const validateRequest = async (input, employeeCedula) => {
  const requestType = input?.requestType;
  const amount = Number(input?.amount);
  const installments = Number(input?.installments);
  const monthlyPayment = Number(input?.monthlyPayment);
  const total = Number(input?.total);

  if (!['loan', 'market'].includes(requestType)) {
    return { error: 'El tipo de solicitud no es válido' };
  }
  if (
    !Number.isSafeInteger(amount)
    || amount <= 0
    || !Number.isInteger(installments)
    || installments < 1
    || installments > 6
    || !Number.isSafeInteger(monthlyPayment)
    || monthlyPayment <= 0
    || !Number.isSafeInteger(total)
    || total <= 0
  ) {
    return { error: 'Los datos de la solicitud no son válidos' };
  }

  if (requestType === 'loan') {
    if (amount > 2000000) {
      return { error: 'El monto no puede ser mayor a 2.000.000 COP' };
    }
    const expectedMonthly = Math.round(calculateInstallment(amount, installments));
    if (monthlyPayment !== expectedMonthly || total !== expectedMonthly * installments) {
      return { error: 'Los valores calculados de la solicitud no coinciden' };
    }
    return {
      request: {
        id: randomUUID(),
        employeeCedula,
        requestType,
        productId: null,
        productName: null,
        amount,
        installments,
        monthlyPayment,
        total,
        status: 'Registrada',
      },
    };
  }

  if (typeof input?.productId !== 'string' || !input.productId.trim()) {
    return { error: 'El producto es obligatorio' };
  }
  const product = await getProductById(input.productId);
  if (!product) return { error: 'El producto no existe' };
  const expectedMonthly = Math.round(calculateInstallment(product.price, installments));
  if (
    amount !== product.price
    || monthlyPayment !== expectedMonthly
    || total !== expectedMonthly * installments
  ) {
    return { error: 'Los valores de la solicitud no coinciden con el producto' };
  }

  return {
    request: {
      id: randomUUID(),
      employeeCedula,
      requestType,
      productId: product.id,
      productName: product.name,
      amount,
      installments,
      monthlyPayment,
      total,
      status: 'Registrada',
    },
  };
};

app.post('/api/requests', requireProfile, async (req, res) => {
  try {
    const validation = await validateRequest(req.body, req.employeeCedula);
    if (validation.error) return res.status(400).json({ mensaje: validation.error });
    await createRequest(validation.request);
    return res.status(201).json({
      id: validation.request.id,
      type: validation.request.requestType === 'loan' ? 'Préstamo' : 'Mercado del hogar',
      productName: validation.request.productName,
      amount: validation.request.amount,
      installments: validation.request.installments,
      monthlyPayment: validation.request.monthlyPayment,
      total: validation.request.total,
      status: validation.request.status,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error al guardar la solicitud:', error);
    return res.status(500).json({ mensaje: 'No se pudo guardar la solicitud' });
  }
});

app.get('/api/requests', requireProfile, async (req, res) => {
  try {
    return res.json(await getRequestsByEmployee(req.employeeCedula));
  } catch (error) {
    console.error('Error al cargar el historial:', error);
    return res.status(500).json({ mensaje: 'No se pudo cargar el historial' });
  }
});

// Endpoint de prueba
app.get('/api/health', (req, res) => {
  res.json({ status: 'El servidor está funcionando' });
});

app.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
  console.log(`Endpoint: POST http://localhost:${PORT}/api/validar-cedula`);
});
