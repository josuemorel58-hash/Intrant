// ==========================================================================
// APLICACIÓN PRINCIPAL DE CARTELERÍA DIGITAL EN REACT (app.jsx)
// ==========================================================================

const { useState, useEffect, useRef } = React;

// Componente de Diapositiva Individual para el Modo TV
function TVSlide({ item, isActive, onMediaEnded, onMediaError }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (isActive && videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(err => {
        console.warn("La reproducción automática del video fue bloqueada por el navegador o falló:", err);
      });
    } else if (!isActive && videoRef.current) {
      videoRef.current.pause();
    }
  }, [isActive]);

  return (
    <div className={`tv-slide-container ${isActive ? 'active' : ''}`}>
      {item.type === 'video' ? (
        <video
          ref={videoRef}
          src={item.url}
          className="tv-media-element"
          muted={false} // Cambiar a true si se desea silencio absoluto por defecto en TV
          playsInline
          onEnded={onMediaEnded}
          onError={(e) => onMediaError(item.id, 'video', e)}
        />
      ) : (
        <img
          src={item.url}
          className="tv-media-element zoom-effect"
          alt={item.title}
          onError={(e) => onMediaError(item.id, 'image', e)}
        />
      )}
    </div>
  );
}

// Componente Principal de la Aplicación
function App() {
  // Enrutador de pantallas: 'tv' | 'login' | 'admin'
  const [view, setView] = useState('tv');
  
  // Datos Multimedia
  const [mediaList, setMediaList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dbConnected, setDbConnected] = useState(false);

  // Estados del Modo TV Slideshow
  const [currentIndex, setCurrentIndex] = useState(0);
  const slideTimerRef = useRef(null);

  // Estados del PIN / Login de Administración
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const correctPin = '1234';

  // Estados del Panel de Administración
  const [activeTab, setActiveTab] = useState('upload'); // 'upload' | 'url'
  const [formTitle, setFormTitle] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formType, setFormType] = useState('image'); // 'image' | 'video'
  const [formDuration, setFormDuration] = useState(10);
  
  // Archivo seleccionado para Subir
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  
  // Toast Notifications
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  // Hora y Fecha para el HUD
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');

  // --------------------------------------------------------------------------
  // EFECTO 1: Inicialización y Reloj del HUD
  // --------------------------------------------------------------------------
  useEffect(() => {
    // Reloj HUD
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      
      const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      setCurrentDate(now.toLocaleDateString('es-ES', options));
    };
    updateTime();
    const clockInterval = setInterval(updateTime, 1000);

    // Obtener los datos iniciales de Supabase
    fetchMedia();

    // Polling inteligente: Actualizar lista cada 30 segundos en segundo plano
    const pollingInterval = setInterval(() => {
      fetchMediaBackground();
    }, 30000);

    return () => {
      clearInterval(clockInterval);
      clearInterval(pollingInterval);
      if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    };
  }, []);

  // --------------------------------------------------------------------------
  // EFECTO 2: Control del Bucle de Diapositivas (Modo TV)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (view !== 'tv' || mediaList.length === 0) {
      if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
      return;
    }

    const currentMedia = mediaList[currentIndex];
    if (!currentMedia) return;

    if (slideTimerRef.current) clearTimeout(slideTimerRef.current);

    // Si es una imagen, avanza tras su duración configurada
    if (currentMedia.type === 'image') {
      const ms = (currentMedia.duration || 10) * 1000;
      slideTimerRef.current = setTimeout(() => {
        nextSlide();
      }, ms);
    }
    // Si es un video, el avance se maneja mediante el callback 'onMediaEnded' del elemento <video>
  }, [currentIndex, mediaList, view]);

  // Mostrar alerta Toast
  const showToast = (message, type = 'info') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 3500);
  };

  // --------------------------------------------------------------------------
  // COMUNICACIÓN CON SUPABASE
  // --------------------------------------------------------------------------
  
  // Obtener lista completa de medios
  const fetchMedia = async () => {
    setLoading(true);
    try {
      if (!window.supabaseClient) {
        showToast("Error: Supabase no está configurado", "error");
        setLoading(false);
        return;
      }

      const { data, error } = await window.supabaseClient
        .from('tv_media')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) throw error;

      setMediaList(data || []);
      setDbConnected(true);
      setCurrentIndex(0); // Resetear al primer slide al recargar
    } catch (err) {
      console.error("Error cargando medios de Supabase:", err);
      showToast("Error al conectar con Supabase. Revise si creó las tablas.", "error");
      setDbConnected(false);
    } finally {
      setLoading(false);
    }
  };

  // Cargar medios en segundo plano para no interrumpir la reproducción actual
  const fetchMediaBackground = async () => {
    try {
      if (!window.supabaseClient || view !== 'tv') return;

      const { data, error } = await window.supabaseClient
        .from('tv_media')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) throw error;

      // Comparar de forma simple si la lista ha cambiado
      const hasChanged = JSON.stringify(data) !== JSON.stringify(mediaList);
      if (hasChanged) {
        console.log("Nueva lista de reproducción detectada en segundo plano.");
        setMediaList(data || []);
        // Si el índice actual ya no existe o es mayor, resetear a 0
        if (currentIndex >= data.length) {
          setCurrentIndex(0);
        }
      }
      setDbConnected(true);
    } catch (err) {
      console.warn("Fallo en sincronización en segundo plano:", err);
      setDbConnected(false);
    }
  };

  // Avanzar diapositiva
  const nextSlide = () => {
    if (mediaList.length === 0) return;
    setMediaList(prevList => {
      // Filtrar solo medios activos para el loop de reproducción
      const activeList = prevList.filter(item => item.active);
      if (activeList.length === 0) return prevList;
      
      setCurrentIndex(prevIndex => {
        // Encontrar el elemento activo actual en la lista completa
        const currentItem = prevList[prevIndex];
        const activeIndex = activeList.findIndex(item => item.id === currentItem?.id);
        
        let nextActiveIndex = (activeIndex + 1) % activeList.length;
        const nextItem = activeList[nextActiveIndex];
        
        // Encontrar la posición del siguiente elemento activo en la lista original
        const nextOriginalIndex = prevList.findIndex(item => item.id === nextItem?.id);
        return nextOriginalIndex >= 0 ? nextOriginalIndex : 0;
      });
      return prevList;
    });
  };

  // Manejador para el término de reproducción de videos
  const handleVideoEnded = () => {
    nextSlide();
  };

  // Manejador en caso de error de carga en alguna imagen o video
  const handleMediaError = (id, type, error) => {
    console.error(`Error al cargar el recurso multimedia (${type}) con ID: ${id}`, error);
    showToast(`Error al reproducir un elemento. Saltando al siguiente...`, "warning");
    // Esperar 3 segundos para dar tiempo y saltar al siguiente diapositiva
    if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    slideTimerRef.current = setTimeout(() => {
      nextSlide();
    }, 3000);
  };

  // --------------------------------------------------------------------------
  // LÓGICA DE TECLADO PIN (LOGIN)
  // --------------------------------------------------------------------------
  const handleKeyPress = (num) => {
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      
      // Si llega a los 4 dígitos, verificar inmediatamente
      if (newPin === correctPin) {
        setTimeout(() => {
          setView('admin');
          setPin('');
          showToast("Sesión iniciada como administrador", "success");
        }, 300);
      } else if (newPin.length === 4) {
        // PIN Incorrecto
        setTimeout(() => {
          setPinError(true);
          setPin('');
          showToast("Código PIN incorrecto", "error");
          setTimeout(() => setPinError(false), 500);
        }, 300);
      }
    }
  };

  const clearPin = () => setPin('');
  const deleteLastDigit = () => setPin(pin.slice(0, -1));

  // --------------------------------------------------------------------------
  // GESTIÓN DEL FORMULARIO DE ADMINISTRACIÓN
  // --------------------------------------------------------------------------
  
  // Agregar Diapositiva por URL Link
  const handleSubmitUrl = async (e) => {
    e.preventDefault();
    if (!formTitle || !formUrl) {
      showToast("Por favor, complete el título y la URL", "warning");
      return;
    }

    try {
      setLoading(true);
      const nextOrder = mediaList.length > 0 ? Math.max(...mediaList.map(m => m.sort_order)) + 1 : 0;
      
      // Intentar autodetectar el tipo si no es video
      let detectedType = formType;
      const fileExt = formUrl.split('?')[0].split('.').pop().toLowerCase();
      if (['mp4', 'webm', 'ogg', 'mov'].includes(fileExt)) {
        detectedType = 'video';
      }

      const { error } = await window.supabaseClient
        .from('tv_media')
        .insert([
          {
            title: formTitle,
            url: formUrl,
            type: detectedType,
            duration: detectedType === 'video' ? 0 : parseInt(formDuration),
            active: true,
            sort_order: nextOrder
          }
        ]);

      if (error) throw error;

      showToast("Elemento agregado correctamente", "success");
      setFormTitle('');
      setFormUrl('');
      setFormDuration(10);
      fetchMedia();
    } catch (err) {
      console.error("Error al registrar URL en la base de datos:", err);
      showToast("Error al guardar el elemento en Supabase", "error");
    } finally {
      setLoading(false);
    }
  };

  // Arrastrar y soltar archivos
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      validateAndSetFile(file);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (file) => {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');

    if (!isImage && !isVideo) {
      showToast("Solo se permiten archivos de imagen o video", "error");
      return;
    }

    setSelectedFile(file);
    if (!formTitle) {
      // Usar nombre de archivo sin extensión como título por defecto
      const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
      setFormTitle(nameWithoutExt);
    }
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    setUploadProgress(0);
  };

  // Subir Archivo y Crear Registro
  const handleUploadFile = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      showToast("Por favor, seleccione un archivo", "warning");
      return;
    }
    if (!formTitle) {
      showToast("Por favor, asigne un título al archivo", "warning");
      return;
    }

    setIsUploading(true);
    setUploadProgress(1);

    try {
      const fileExt = selectedFile.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
      const filePath = `signage/${fileName}`;

      // 1. Subir el archivo al bucket de almacenamiento 'media'
      const { data: uploadData, error: uploadError } = await window.supabaseClient.storage
        .from('media')
        .upload(filePath, selectedFile, {
          cacheControl: '3600',
          upsert: false,
          onUploadProgress: (progress) => {
            const percent = (progress.loaded / progress.total) * 100;
            setUploadProgress(Math.round(percent));
          }
        });

      if (uploadError) throw uploadError;

      // 2. Obtener la URL pública del archivo cargado
      const { data: publicUrlData } = window.supabaseClient.storage
        .from('media')
        .getPublicUrl(filePath);

      const fileUrl = publicUrlData.publicUrl;
      const mediaType = selectedFile.type.startsWith('video/') ? 'video' : 'image';

      // 3. Crear el registro en la base de datos
      const nextOrder = mediaList.length > 0 ? Math.max(...mediaList.map(m => m.sort_order)) + 1 : 0;
      
      const { error: dbError } = await window.supabaseClient
        .from('tv_media')
        .insert([
          {
            title: formTitle,
            url: fileUrl,
            type: mediaType,
            duration: mediaType === 'video' ? 0 : parseInt(formDuration),
            active: true,
            sort_order: nextOrder
          }
        ]);

      if (dbError) throw dbError;

      showToast("¡Archivo subido y publicado correctamente!", "success");
      setFormTitle('');
      setSelectedFile(null);
      setUploadProgress(0);
      setFormDuration(10);
      fetchMedia();
    } catch (err) {
      console.error("Error subiendo el archivo:", err);
      showToast(`Error al subir el archivo: ${err.message || 'Cree el bucket "media"'}`, "error");
    } finally {
      setIsUploading(false);
    }
  };

  // --------------------------------------------------------------------------
  // ACCIONES RÁPIDAS DEL PANEL DE CONTROL (EN TARJETA)
  // --------------------------------------------------------------------------

  // Alternar Activo/Inactivo
  const toggleActive = async (id, currentStatus) => {
    try {
      const { error } = await window.supabaseClient
        .from('tv_media')
        .update({ active: !currentStatus })
        .eq('id', id);

      if (error) throw error;
      
      // Actualizar localmente de inmediato para mejorar la respuesta UI
      setMediaList(mediaList.map(m => m.id === id ? { ...m, active: !currentStatus } : m));
      showToast(!currentStatus ? "Elemento activado en el bucle" : "Elemento pausado", "info");
    } catch (err) {
      console.error("Error al actualizar estado:", err);
      showToast("Error al actualizar estado", "error");
    }
  };

  // Modificar Duración de Imagen
  const handleDurationBlur = async (id, durationVal) => {
    const val = parseInt(durationVal);
    if (isNaN(val) || val <= 0) {
      showToast("La duración debe ser un número entero mayor a 0", "warning");
      return;
    }
    try {
      const { error } = await window.supabaseClient
        .from('tv_media')
        .update({ duration: val })
        .eq('id', id);

      if (error) throw error;
      setMediaList(mediaList.map(m => m.id === id ? { ...m, duration: val } : m));
      showToast(`Duración actualizada a ${val} segundos`, "success");
    } catch (err) {
      console.error("Error al guardar duración:", err);
      showToast("Error al actualizar la duración", "error");
    }
  };

  // Eliminar diapositiva
  const handleDelete = async (id, fileUrl) => {
    if (!confirm("¿Está seguro de que desea eliminar este elemento por completo?")) return;

    try {
      setLoading(true);
      
      // 1. Si el archivo está alojado en nuestro Supabase Storage, intentar borrarlo del storage
      if (fileUrl.includes('/storage/v1/object/public/media/')) {
        const filePath = fileUrl.split('/storage/v1/object/public/media/')[1];
        if (filePath) {
          const { error: deleteStorageError } = await window.supabaseClient.storage
            .from('media')
            .remove([filePath]);
          if (deleteStorageError) {
            console.warn("No se pudo eliminar el archivo físico del Storage (puede que ya no exista):", deleteStorageError);
          }
        }
      }

      // 2. Eliminar el registro en la base de datos
      const { error } = await window.supabaseClient
        .from('tv_media')
        .delete()
        .eq('id', id);

      if (error) throw error;

      showToast("Elemento eliminado", "success");
      fetchMedia();
    } catch (err) {
      console.error("Error al eliminar elemento:", err);
      showToast("Error al eliminar", "error");
      setLoading(false);
    }
  };

  // Reordenar elementos (Subir / Bajar prioridad)
  const changeOrder = async (index, direction) => {
    const nextIndex = direction === 'up' ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= mediaList.length) return;

    const itemA = mediaList[index];
    const itemB = mediaList[nextIndex];

    // Intercambiar sort_order
    const tempOrder = itemA.sort_order;
    itemA.sort_order = itemB.sort_order;
    itemB.sort_order = tempOrder;

    try {
      // Actualizar base de datos
      const updateA = window.supabaseClient.from('tv_media').update({ sort_order: itemA.sort_order }).eq('id', itemA.id);
      const updateB = window.supabaseClient.from('tv_media').update({ sort_order: itemB.sort_order }).eq('id', itemB.id);

      const [resA, resB] = await Promise.all([updateA, updateB]);

      if (resA.error) throw resA.error;
      if (resB.error) throw resB.error;

      // Actualizar localmente y ordenar
      const newList = [...mediaList];
      newList[index] = itemB;
      newList[nextIndex] = itemA;
      setMediaList(newList);
      
      showToast("Orden de visualización actualizado", "success");
    } catch (err) {
      console.error("Error al reordenar elementos:", err);
      showToast("Error al guardar el orden", "error");
      fetchMedia(); // Recargar en caso de error para sincronizar
    }
  };

  // --------------------------------------------------------------------------
  // RENDER DE PANTALLAS
  // --------------------------------------------------------------------------
  
  // 1. MODO TV REPRODUCTOR
  if (view === 'tv') {
    const activeMediaItems = mediaList.filter(item => item.active);

    return (
      <div className="tv-viewport">
        {/* Disparador invisible en esquina para ir a Admin */}
        <div 
          className="tv-admin-trigger" 
          onClick={() => setView('login')}
          title="Panel de Administración"
        >
          <i className="fa-solid fa-lock"></i>
        </div>

        {/* Reproductor de Diapositivas */}
        {activeMediaItems.length > 0 ? (
          activeMediaItems.map((item, index) => {
            const isActive = mediaList[currentIndex]?.id === item.id;
            return (
              <TVSlide
                key={item.id}
                item={item}
                isActive={isActive}
                onMediaEnded={handleVideoEnded}
                onMediaError={handleMediaError}
              />
            );
          })
        ) : (
          <div className="tv-empty-state">
            <i className="fa-solid fa-tv"></i>
            <h2>Pantalla de Cartelería Digital</h2>
            <p style={{ maxWidth: '500px', fontSize: '1.1rem', opacity: 0.8 }}>
              {loading 
                ? "Conectando con la base de datos de Supabase..." 
                : "No hay imágenes o videos activos para mostrar en este bucle. Entre al panel de administración para añadir archivos multimedia."
              }
            </p>
            {!loading && (
              <button className="btn btn-primary" onClick={() => setView('login')} style={{ marginTop: '10px' }}>
                <i className="fa-solid fa-gears"></i> Ir al Panel de Control
              </button>
            )}
          </div>
        )}

        {/* HUD Elegante de Reloj y Estado */}
        <div className="tv-hud">
          <div className="tv-hud-clock">{currentTime}</div>
          <div className="tv-hud-info">
            <div className="tv-hud-date">{currentDate}</div>
            <div className="tv-hud-status" style={{ color: dbConnected ? 'var(--accent)' : 'var(--danger)' }}>
              <span className="tv-hud-dot" style={{ 
                backgroundColor: dbConnected ? 'var(--accent)' : 'var(--danger)',
                boxShadow: `0 0 8px ${dbConnected ? 'var(--accent)' : 'var(--danger)'}`
              }}></span>
              {dbConnected ? "Transmisión en Vivo" : "Desconectado de Supabase"}
            </div>
          </div>
        </div>

        {/* Notificación flotante */}
        <div className={`toast toast-${toast.type} ${toast.show ? 'show' : ''}`}>
          <i className={
            toast.type === 'success' ? 'fa-solid fa-circle-check' :
            toast.type === 'error' ? 'fa-solid fa-circle-exclamation' : 'fa-solid fa-circle-info'
          }></i>
          <span>{toast.message}</span>
        </div>
      </div>
    );
  }

  // 2. FORMULARIO DE ACCESO (LOGIN PIN)
  if (view === 'login') {
    return (
      <div className="login-overlay">
        <div className={`login-card ${pinError ? 'error-shake' : ''}`}>
          <div className="login-icon">
            <i className="fa-solid fa-shield-halved"></i>
          </div>
          <h2>Acceso Seguro</h2>
          <p>Ingrese el código PIN de seguridad para acceder al panel de control</p>
          
          <div className="pin-display">
            {[0, 1, 2, 3].map((idx) => (
              <div 
                key={idx} 
                className={`pin-dot ${pin.length > idx ? 'filled' : ''}`}
              ></div>
            ))}
          </div>

          <div className="pin-keypad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button 
                key={num} 
                className="keypad-btn" 
                onClick={() => handleKeyPress(num.toString())}
              >
                {num}
              </button>
            ))}
            <button className="keypad-btn action" onClick={clearPin} title="Borrar Todo">
              C
            </button>
            <button className="keypad-btn" onClick={() => handleKeyPress('0')}>
              0
            </button>
            <button className="keypad-btn action" onClick={deleteLastDigit} title="Borrar Último">
              <i className="fa-solid fa-delete-left"></i>
            </button>
          </div>

          <button 
            className="btn btn-secondary" 
            onClick={() => setView('tv')} 
            style={{ marginTop: '30px', width: '100%', justifyContent: 'center' }}
          >
            <i className="fa-solid fa-circle-chevron-left"></i> Cancelar y Volver a TV
          </button>
        </div>
      </div>
    );
  }

  // 3. PANEL DE CONTROL DE ADMINISTRACIÓN
  return (
    <div className="admin-layout">
      {/* Barra superior de administración */}
      <header className="admin-header">
        <div className="admin-logo">
          <i className="fa-solid fa-sliders"></i>
          <div>
            <h1>Administrador de Pantalla</h1>
            <div style={{ fontSize: '0.75rem', color: dbConnected ? 'var(--accent)' : 'var(--danger)', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span className="tv-hud-dot" style={{ 
                width: '6px', height: '6px',
                backgroundColor: dbConnected ? 'var(--accent)' : 'var(--danger)',
                boxShadow: `0 0 6px ${dbConnected ? 'var(--accent)' : 'var(--danger)'}`
              }}></span>
              {dbConnected ? "Conectado al Cloud (Supabase)" : "Sin Conexión al Servidor"}
            </div>
          </div>
        </div>

        <div className="admin-header-actions">
          <button className="btn btn-secondary" onClick={fetchMedia} disabled={loading}>
            <i className="fa-solid fa-rotate"></i> Actualizar
          </button>
          <button className="btn btn-primary" onClick={() => setView('tv')}>
            <i className="fa-solid fa-tv"></i> Iniciar Modo TV
          </button>
        </div>
      </header>

      {/* Contenedor central */}
      <main className="admin-container">
        
        {/* Panel izquierdo: Formulario de Subida/Registro */}
        <section className="form-panel">
          <h2 className="panel-title">
            <i className="fa-solid fa-circle-plus"></i> Añadir Contenido
          </h2>
          
          <div className="tab-buttons">
            <button 
              className={`tab-btn ${activeTab === 'upload' ? 'active' : ''}`}
              onClick={() => setActiveTab('upload')}
            >
              <i className="fa-solid fa-cloud-arrow-up"></i> Subir Archivo
            </button>
            <button 
              className={`tab-btn ${activeTab === 'url' ? 'active' : ''}`}
              onClick={() => setActiveTab('url')}
            >
              <i className="fa-solid fa-link"></i> Dirección URL
            </button>
          </div>

          {/* FORMULARIO 1: SUBIR ARCHIVO LOCAL */}
          {activeTab === 'upload' && (
            <form onSubmit={handleUploadFile}>
              <div className="form-group">
                <label>Archivo Multimedia (Imagen o Video)</label>
                <div 
                  className={`dropzone ${isDragActive ? 'drag-active' : ''}`}
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById('file-input').click()}
                >
                  <input 
                    type="file" 
                    id="file-input" 
                    style={{ display: 'none' }} 
                    accept="image/*,video/*"
                    onChange={handleFileChange}
                  />
                  <i className="fa-solid fa-images"></i>
                  <p>Arrastre un archivo aquí o haga clic para seleccionar</p>
                  <span>Soporta JPG, PNG, GIF, MP4, WEBM</span>
                </div>

                {/* Vista previa de archivo seleccionado */}
                {selectedFile && (
                  <div className="file-preview-box">
                    <div className="file-preview-info">
                      <i className={selectedFile.type.startsWith('video/') ? 'fa-solid fa-file-video' : 'fa-solid fa-file-image'}></i>
                      <div>
                        <div className="file-name" title={selectedFile.name}>{selectedFile.name}</div>
                        <div className="file-size">{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</div>
                      </div>
                    </div>
                    <button type="button" className="remove-file-btn" onClick={removeSelectedFile}>
                      <i className="fa-solid fa-trash-can"></i>
                    </button>
                  </div>
                )}

                {/* Barra de progreso de subida */}
                {isUploading && (
                  <div style={{ marginTop: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      <span>Subiendo archivo al servidor...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="progress-bar-container">
                      <div className="progress-bar" style={{ width: `${uploadProgress}%` }}></div>
                    </div>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="upload-title">Nombre / Título de la Diapositiva</label>
                <input 
                  type="text" 
                  id="upload-title"
                  className="form-control" 
                  placeholder="Ej. Promoción de Verano 2026"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  disabled={isUploading}
                />
              </div>

              {selectedFile && !selectedFile.type.startsWith('video/') && (
                <div className="form-group">
                  <label htmlFor="upload-duration">Duración de Visualización (Segundos)</label>
                  <input 
                    type="number" 
                    id="upload-duration"
                    className="form-control" 
                    min="2"
                    value={formDuration}
                    onChange={(e) => setFormDuration(e.target.value)}
                    disabled={isUploading}
                  />
                </div>
              )}

              <button 
                type="submit" 
                className="btn btn-accent" 
                style={{ width: '100%', marginTop: '10px', justifyContent: 'center' }}
                disabled={isUploading || !selectedFile}
              >
                {isUploading ? (
                  <>
                    <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div> Subiendo...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-paper-plane"></i> Subir y Publicar
                  </>
                )}
              </button>
            </form>
          )}

          {/* FORMULARIO 2: REGISTRO DE DIRECCIÓN URL */}
          {activeTab === 'url' && (
            <form onSubmit={handleSubmitUrl}>
              <div className="form-group">
                <label htmlFor="url-title">Nombre / Título</label>
                <input 
                  type="text" 
                  id="url-title"
                  className="form-control" 
                  placeholder="Ej. Cartelera Informativa" 
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="url-link">Dirección de la Imagen o Video (URL)</label>
                <input 
                  type="url" 
                  id="url-link"
                  className="form-control" 
                  placeholder="https://ejemplo.com/imagen.jpg" 
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="url-type">Tipo de Contenido</label>
                <select 
                  id="url-type"
                  className="form-control" 
                  value={formType}
                  onChange={(e) => setFormType(e.target.value)}
                >
                  <option value="image">Imagen (Estático)</option>
                  <option value="video">Video (Multimedia)</option>
                </select>
              </div>

              {formType === 'image' && (
                <div className="form-group">
                  <label htmlFor="url-duration">Duración de Visualización (Segundos)</label>
                  <input 
                    type="number" 
                    id="url-duration"
                    className="form-control" 
                    min="2"
                    value={formDuration}
                    onChange={(e) => setFormDuration(e.target.value)}
                  />
                </div>
              )}

              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ width: '100%', marginTop: '10px', justifyContent: 'center' }}
                disabled={loading}
              >
                <i className="fa-solid fa-circle-check"></i> Registrar Contenido
              </button>
            </form>
          )}

        </section>

        {/* Panel derecho: Gestor y lista de medios existentes */}
        <section className="list-panel">
          <div className="list-panel-header">
            <h2 className="panel-title" style={{ borderBottom: 'none', paddingBottom: 0, marginBottom: 0 }}>
              <i className="fa-solid fa-photo-film"></i> Contenido en Bucle
            </h2>
            <div className="list-count">
              {mediaList.length} {mediaList.length === 1 ? 'elemento' : 'elementos'} en total
            </div>
          </div>

          {loading && mediaList.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '100px 0', gap: '15px' }}>
              <div className="spinner" style={{ width: '50px', height: '50px', borderWidth: '4px' }}></div>
              <p style={{ color: 'var(--text-muted)' }}>Cargando elementos multimedia del servidor...</p>
            </div>
          ) : (
            <div className="media-grid">
              {mediaList.length > 0 ? (
                mediaList.map((item, index) => (
                  <div 
                    key={item.id} 
                    className={`media-card ${!item.active ? 'inactive' : ''}`}
                  >
                    {/* Visualización de tipo */}
                    <span className="badge badge-type">
                      {item.type === 'video' ? (
                        <><i className="fa-solid fa-video"></i> Video</>
                      ) : (
                        <><i className="fa-solid fa-image"></i> Imagen</>
                      )}
                    </span>
                    
                    {/* Indicador de orden */}
                    <span className="badge badge-order" title="Prioridad de reproducción">
                      {index + 1}
                    </span>

                    {/* Mini vista previa */}
                    <div className="media-card-preview">
                      {item.type === 'video' ? (
                        <video src={item.url} muted playsInline style={{ pointerEvents: 'none' }} />
                      ) : (
                        <img src={item.url} alt={item.title} />
                      )}
                    </div>

                    {/* Detalles */}
                    <div className="media-card-body">
                      <h3 className="media-card-title" title={item.title}>
                        {item.title}
                      </h3>

                      <div className="media-card-meta">
                        <div className="meta-row">
                          <span className="meta-label">Bucle Activo:</span>
                          <span className="meta-value">
                            <label className="switch">
                              <input 
                                type="checkbox" 
                                checked={item.active} 
                                onChange={() => toggleActive(item.id, item.active)}
                              />
                              <span className="slider"></span>
                            </label>
                          </span>
                        </div>

                        {item.type === 'image' && (
                          <div className="meta-row">
                            <span className="meta-label">Duración:</span>
                            <span className="meta-value">
                              <input 
                                type="number" 
                                className="card-input-duration"
                                defaultValue={item.duration}
                                min="2"
                                onBlur={(e) => handleDurationBlur(item.id, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleDurationBlur(item.id, e.target.value);
                                    e.target.blur();
                                  }
                                }}
                              />
                              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>seg</span>
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Botonera de acciones inferiores */}
                      <div className="media-card-footer">
                        <div className="card-order-controls">
                          <button 
                            className="order-btn" 
                            title="Subir prioridad" 
                            disabled={index === 0}
                            onClick={() => changeOrder(index, 'up')}
                          >
                            <i className="fa-solid fa-arrow-up"></i>
                          </button>
                          <button 
                            className="order-btn" 
                            title="Bajar prioridad" 
                            disabled={index === mediaList.length - 1}
                            onClick={() => changeOrder(index, 'down')}
                          >
                            <i className="fa-solid fa-arrow-down"></i>
                          </button>
                        </div>

                        <button 
                          className="card-delete-btn" 
                          title="Eliminar elemento"
                          onClick={() => handleDelete(item.id, item.url)}
                        >
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      </div>

                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-list-card">
                  <i className="fa-solid fa-folder-open"></i>
                  <h3>Lista de Reproducción Vacía</h3>
                  <p>Aún no ha agregado elementos. Suba archivos o registre enlaces a la izquierda para empezar.</p>
                </div>
              )}
            </div>
          )}

        </section>

      </main>

      {/* Notificación flotante */}
      <div className={`toast toast-${toast.type} ${toast.show ? 'show' : ''}`}>
        <i className={
          toast.type === 'success' ? 'fa-solid fa-circle-check' :
          toast.type === 'error' ? 'fa-solid fa-circle-exclamation' : 'fa-solid fa-circle-info'
        }></i>
        <span>{toast.message}</span>
      </div>
    </div>
  );
}

// Renderizar la Aplicación en el DOM
const container = document.getElementById('root');
const root = ReactDOM.createRoot(container);
root.render(<App />);
