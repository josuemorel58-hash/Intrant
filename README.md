# Sistema de Cartelería Digital para TV 📺✨

Este proyecto es una aplicación web premium de **Cartelería Digital (Digital Signage)** desarrollada en React. Está especialmente optimizada para ejecutarse a pantalla completa en navegadores de Smart TV, monitores comerciales o tablets, reproduciendo imágenes y videos en un bucle continuo de forma indefinida.

El proyecto incluye un **Panel de Administración** protegido por PIN de seguridad (`1234` por defecto) que permite subir archivos multimedia directamente al servicio de la nube **Supabase**, ordenar la prioridad, pausar elementos o modificar sus tiempos de rotación.

---

## 🛠️ Configuración de Supabase (Paso Obligatorio)

Dado que ya ha proporcionado sus credenciales de Supabase (las cuales ya están configuradas en el archivo [config.js](file:///c:/Users/Gloribi%20Morel/intrnt/config.js)), solo necesita crear la tabla de base de datos y configurar el almacenamiento de archivos (Bucket).

Siga estos sencillos pasos:

1. Inicie sesión en su consola de [Supabase](https://supabase.com).
2. Seleccione su proyecto: `axsmmhnkculocbjqfyfi`.
3. En el menú lateral izquierdo, haga clic en **SQL Editor**.
4. Haga clic en **New query** (Nueva consulta).
5. Copie y pegue todo el siguiente script de SQL y presione el botón **Run** (Ejecutar) en la esquina inferior derecha:

```sql
-- =========================================================================
-- 1. CREACIÓN DE LA TABLA DE MEDIOS MULTIMEDIA
-- =========================================================================
CREATE TABLE IF NOT EXISTS public.tv_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('image', 'video')),
    duration INTEGER DEFAULT 10 NOT NULL, -- Duración en segundos (solo para imágenes)
    active BOOLEAN DEFAULT true NOT NULL,
    sort_order INTEGER DEFAULT 0 NOT NULL
);

-- =========================================================================
-- 2. HABILITAR SEGURIDAD DE FILAS (ROW LEVEL SECURITY)
-- =========================================================================
ALTER TABLE public.tv_media ENABLE ROW LEVEL SECURITY;

-- =========================================================================
-- 3. POLÍTICAS DE ACCESO PÚBLICO DE LECTURA Y ESCRITURA (ANON KEY)
-- =========================================================================
CREATE POLICY "Permitir lectura pública" ON public.tv_media FOR SELECT TO anon USING (true);
CREATE POLICY "Permitir inserción pública" ON public.tv_media FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Permitir actualización pública" ON public.tv_media FOR UPDATE TO anon USING (true) WITH CHECK (true);
CREATE POLICY "Permitir borrado público" ON public.tv_media FOR DELETE TO anon USING (true);

-- =========================================================================
-- 4. CREACIÓN DEL BUCKET DE ALMACENAMIENTO DE ARCHIVOS
-- =========================================================================
INSERT INTO storage.buckets (id, name, public) 
VALUES ('media', 'media', true)
ON CONFLICT (id) DO NOTHING;

-- =========================================================================
-- 5. POLÍTICAS DE ACCESO PARA SUBIDAS Y LECTURAS EN STORAGE
-- =========================================================================
CREATE POLICY "Permitir lectura pública de archivos" ON storage.objects FOR SELECT TO anon USING (bucket_id = 'media');
CREATE POLICY "Permitir subida pública de archivos" ON storage.objects FOR INSERT TO anon WITH CHECK (bucket_id = 'media');
CREATE POLICY "Permitir actualización pública de archivos" ON storage.objects FOR UPDATE TO anon USING (bucket_id = 'media') WITH CHECK (bucket_id = 'media');
CREATE POLICY "Permitir borrado público de archivos" ON storage.objects FOR DELETE TO anon USING (bucket_id = 'media');
```

¡Y listo! Al presionar **Run**, Supabase creará la base de datos de manera instantánea y configurará la carpeta inteligente `media` para almacenar las imágenes o videos que suba.

---

## 🚀 Cómo Ejecutar la Aplicación

Debido a que el proyecto no requiere compilaciones complejas locales de Node.js, puede iniciarlo de varias formas sencillas:

### Opción 1: Abrir Directamente (Sin instalación)
Simplemente busque el archivo [index.html](file:///c:/Users/Gloribi%20Morel/intrnt/index.html) en su explorador de archivos de Windows y haga doble clic para abrirlo en su navegador preferido (Brave, Chrome, Edge, etc.).

### Opción 2: Publicar Gratis en la Web (Recomendado para TV)
Para abrirlo de forma sencilla en una Smart TV, es ideal tener una dirección corta en Internet.
1. Ingrese a [Netlify Drop](https://app.netlify.com/drop) o [Vercel](https://vercel.com).
2. Arrastre y suelte toda la carpeta `intrnt` en la página.
3. Se generará un enlace público gratuito en menos de 10 segundos (ejemplo: `https://mi-pantalla-tv.netlify.app`).
4. Escriba esa dirección en el navegador de su Smart TV y se ejecutará a pantalla completa de forma inmediata.

---

## 🎮 Instrucciones de Uso

### Bucle de TV (Modo Pantalla Completa)
* Al abrir la aplicación, comenzará a reproducir en loop continuo todas las imágenes y videos que estén marcados como activos.
* El HUD mostrará la **hora actual de alta precisión (segundo a segundo)**, la **fecha actual** y un **indicador de estado en tiempo real (luz verde)** que pulsa indicando si está conectado a su base de datos Supabase de forma correcta.

### 🔑 Cómo ingresar al Panel de Administración
Para evitar que personas ajenas alteren su pantalla, el botón de acceso está oculto:
1. Mueva su ratón hacia la **esquina superior izquierda** de la pantalla (o de un toque en esa esquina si es una pantalla táctil como móvil o tablet).
2. Aparecerá un botón flotante con un candado (`fa-lock`). Haga clic en él.
3. Se abrirá un panel digital que le pedirá ingresar su código PIN de seguridad.
4. El PIN por defecto es **`1234`**.
5. Al completarlo, ingresará instantáneamente al panel de control.

### Características del Panel Administrativo
* **Subir Archivos**: Arrastre o seleccione imágenes (JPG, PNG, GIF) o videos (MP4, WEBM) desde su computadora o celular. La aplicación los subirá a Supabase Storage y creará el registro de forma automática.
* **Agregar por URL**: ¿Tiene imágenes alojadas en otros sitios web? Ingrese el título y enlace directo para agregarlas instantáneamente.
* **Activar/Pausar**: Puede apagar una diapositiva temporalmente usando el interruptor deslizante (`Toggle Switch`) sin necesidad de borrarla.
* **Ordenar Prioridad**: Use las flechas arriba/abajo (`↑` / `↓`) para reordenar qué contenido se muestra primero.
* **Definir Duración**: En las imágenes, puede escribir los segundos exactos de visualización en la casilla numérica y presionar Enter. Los videos se reproducen completos automáticamente.
* **Eliminar**: Elimina el registro de la base de datos y borra físicamente el archivo cargado en Supabase Storage para liberar espacio.
