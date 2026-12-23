# Backend Zona Cash

## Configuración de MySQL

1. Crea una base MySQL en el hosting.
2. Ejecuta `schema.sql` desde el panel SQL del hosting.
3. Copia `.env.example` como `.env` para pruebas locales.
4. Configura las variables `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`.
5. Instala dependencias:

   ```bash
   npm install
   ```

6. Migra los productos actuales:

   ```bash
   npm run migrate:products
   ```

7. Inicia el servidor:

   ```bash
   npm start
   ```

En el hosting, agrega las variables de entorno desde el panel del servicio. No subas `.env` al repositorio.

## Excel de empleados en Microsoft Drive

La fuente local (`empleados.xlsx`) se mantiene como opción predeterminada. Para usar Microsoft Graph:

1. Registra una aplicación en Microsoft Entra ID.
2. Concede permiso de aplicación `Files.Read.All`.
3. Obtén el consentimiento de administrador.
4. Configura:

   ```text
   EMPLOYEE_SOURCE=graph
   MICROSOFT_TENANT_ID=
   MICROSOFT_CLIENT_ID=
   MICROSOFT_CLIENT_SECRET=
   MICROSOFT_DRIVE_ID=
   MICROSOFT_ITEM_ID=
   MICROSOFT_WORKSHEET_NAME=Hoja1
   ```

`MICROSOFT_DRIVE_ID` y `MICROSOFT_ITEM_ID` deben corresponder al archivo Excel. La primera fila debe contener los encabezados de empleados.
