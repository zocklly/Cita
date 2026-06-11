/* ==========================================================================
   LOGICA PRINCIPAL - PROPUESTA ROMÁNTICA VIRAL
   Controlador interactivo con Web Audio API y Partículas de Canvas
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // --- ELEMENTOS DEL DOM ---
  const canvas = document.getElementById('particles-canvas');
  const ctx = canvas.getContext('2d');
  
  const cardProposal = document.getElementById('card-proposal');
  const cardPayment = document.getElementById('card-payment');
  const cardSuccess = document.getElementById('card-success');
  const loadingOverlay = document.getElementById('loading-overlay');
  
  const btnYes = document.getElementById('btn-yes');
  const btnNo = document.getElementById('btn-no');
  const btnPay = document.getElementById('btn-pay');
  const btnRestart = document.getElementById('btn-restart');
  
  const fakeForm = document.getElementById('fake-payment-form');
  const inputCardNumber = document.getElementById('card-number');
  const inputCardExpiry = document.getElementById('card-expiry');
  const inputCardCvv = document.getElementById('card-cvv');
  const cardBrandIcon = document.querySelector('.card-brand-icon');

  // --- VARIABLES DE ESTADO ---
  let particles = [];
  let isSuccessScreen = false;
  let audioCtx = null;
  let soundEnabled = true;
  let noClicksBlockedCount = 0;
  
  // Posición base inicial del botón NO para la física de repulsión
  let baseCX = 0;
  let baseCY = 0;
  let tx = 0; // Traslación acumulada en X
  let ty = 0; // Traslación acumulada en Y
  let lastSoundTime = 0;

  // Control dinámico de scroll para evitar barras durante el juego de NO
  function setScrollable(allow) {
    if (allow) {
      document.body.style.overflow = 'auto';
      document.documentElement.style.overflow = 'auto';
    } else {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
  }
  setScrollable(false); // Iniciar sin scroll

  // --- 1. CONFIGURACIÓN DEL CANVAS & EFECTOS DE PARTÍCULAS ---
  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // Clase Partícula (Corazones y Brillos)
  class Particle {
    constructor(x, y, isBurst = false) {
      this.x = x;
      this.y = y;
      this.isBurst = isBurst;
      
      this.type = Math.random() > 0.4 ? 'heart' : 'sparkle';
      this.size = this.type === 'heart' ? (6 + Math.random() * 14) : (2 + Math.random() * 5);
      
      if (isBurst) {
        // Explosión radial
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 7;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed - 1.5; // Sesgo hacia arriba
        this.gravity = 0.12;
      } else {
        // Flotación pasiva vertical
        this.vx = (Math.random() - 0.5) * 1.2;
        this.vy = -(0.6 + Math.random() * 1.2);
        this.gravity = 0;
      }
      
      // Paleta romántica
      const colors = [
        'rgba(255, 77, 109, 0.85)',  // Rojo suave
        'rgba(255, 117, 143, 0.85)', // Fresa
        'rgba(255, 179, 198, 0.85)', // Rosa pastel
        'rgba(201, 24, 74, 0.85)',   // Fresa oscuro
        'rgba(255, 240, 243, 0.9)'    // Tono crema
      ];
      
      if (this.type === 'sparkle') {
        // Los brillos pueden ser dorados o blancos
        this.color = Math.random() > 0.5 ? 'rgba(255, 215, 0, 0.9)' : 'rgba(255, 255, 255, 0.9)';
      } else {
        this.color = colors[Math.floor(Math.random() * colors.length)];
      }
      
      this.alpha = 1;
      this.decay = isBurst ? (0.012 + Math.random() * 0.018) : (0.002 + Math.random() * 0.004);
      this.rotation = Math.random() * Math.PI * 2;
      this.rotationSpeed = (Math.random() - 0.5) * 0.06;
    }
    
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.vy += this.gravity;
      this.alpha -= this.decay;
      this.rotation += this.rotationSpeed;
    }
    
    draw() {
      ctx.save();
      ctx.globalAlpha = this.alpha;
      ctx.fillStyle = this.color;
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      
      if (this.type === 'heart') {
        ctx.beginPath();
        ctx.moveTo(0, -this.size / 4);
        // Hump izquierdo
        ctx.bezierCurveTo(-this.size / 2, -this.size, -this.size, -this.size / 2, -this.size, 0);
        // Curva inferior izquierda hacia la punta
        ctx.bezierCurveTo(-this.size, this.size / 2, -this.size / 2, this.size * 0.8, 0, this.size);
        // Curva inferior derecha desde la punta
        ctx.bezierCurveTo(this.size / 2, this.size * 0.8, this.size, this.size / 2, this.size, 0);
        // Hump derecho
        ctx.bezierCurveTo(this.size, -this.size / 2, this.size / 2, -this.size, 0, -this.size / 4);
        ctx.fill();
      } else {
        // Brillo (Estrella de 4 puntas)
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          ctx.lineTo(0, -this.size);
          ctx.lineTo(this.size / 3, -this.size / 3);
          ctx.rotate(Math.PI / 2);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Generador de ráfagas (Burst) en coordenadas específicas
  function createBurst(x, y, count = 40) {
    for (let i = 0; i < count; i++) {
      particles.push(new Particle(x, y, true));
    }
  }

  // Bucle de animación principal (60 FPS)
  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Generar partículas de fondo pasivas
    const spawnRate = isSuccessScreen ? 0.35 : 0.08;
    if (Math.random() < spawnRate) {
      const startX = Math.random() * canvas.width;
      particles.push(new Particle(startX, canvas.height + 20, false));
    }
    
    // Actualizar y dibujar cada partícula
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.update();
      p.draw();
      
      // Eliminar partículas fuera de la pantalla o transparentes
      if (p.alpha <= 0 || p.y < -30 || p.x < -30 || p.x > canvas.width + 30) {
        particles.splice(i, 1);
      }
    }
    
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  // --- 2. SINTETIZADOR DE EFECTOS DE SONIDO (WEB AUDIO API) ---
  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  // Sonido de Evasión (Bubble Pop / Resbaladizo)
  function playBubbleSound() {
    if (!soundEnabled) return;
    initAudio();
    
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    osc.type = 'sine';
    // Desplazamiento rápido de frecuencias
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(750, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(250, now + 0.12);
    
    gainNode.gain.setValueAtTime(0.18, now);
    gainNode.gain.linearRampToValueAtTime(0.001, now + 0.12);
    
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // Sonido de Aceptación (Arpegio celestial/campanita)
  function playChimeSound() {
    if (!soundEnabled) return;
    initAudio();
    
    const now = audioCtx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5 - E5 - G5 - C6 (Arpegio Do Mayor)
    
    notes.forEach((freq, index) => {
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      const timeOffset = index * 0.07;
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + timeOffset);
      
      gainNode.gain.setValueAtTime(0, now + timeOffset);
      gainNode.gain.linearRampToValueAtTime(0.12, now + timeOffset + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + 0.35);
      
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      osc.start(now + timeOffset);
      osc.stop(now + timeOffset + 0.35);
    });
  }

  // Sonido de Pago Cómico (Caja registradora / Moneda)
  function playCoinSound() {
    if (!soundEnabled) return;
    initAudio();
    
    const now = audioCtx.currentTime;
    // Tono metálico rápido
    const notes = [987.77, 1318.51]; // B5, E6
    const timings = [0, 0.08];
    const durations = [0.08, 0.4];
    
    notes.forEach((freq, index) => {
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + timings[index]);
      
      gainNode.gain.setValueAtTime(0, now + timings[index]);
      gainNode.gain.linearRampToValueAtTime(0.15, now + timings[index] + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + timings[index] + durations[index]);
      
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      osc.start(now + timings[index]);
      osc.stop(now + timings[index] + durations[index]);
    });
  }

  // (Control de sonido físico removido)

  // Activar audio automáticamente en la primera interacción de la pantalla
  document.body.addEventListener('click', () => {
    initAudio();
  }, { once: true });

  // --- 3. COMPORTAMIENTO DE BARRERA MAGNÉTICA DEL BOTÓN "NO" ---
  
  function updateBasePosition() {
    // Para medir la posición base del botón de forma correcta, temporalmente quitamos transformaciones
    const originalTransform = btnNo.style.transform;
    const originalTransition = btnNo.style.transition;
    
    btnNo.style.transition = 'none';
    btnNo.style.transform = 'none';
    
    const rect = btnNo.getBoundingClientRect();
    baseCX = rect.left + rect.width / 2;
    baseCY = rect.top + rect.height / 2;
    
    btnNo.style.transform = originalTransform;
    btnNo.style.transition = originalTransition;
  }

  // Medir posición en momentos clave
  window.addEventListener('resize', updateBasePosition);
  window.addEventListener('scroll', updateBasePosition);
  
  // Inicializar base de forma perezosa la primera vez
  setTimeout(updateBasePosition, 100);

  function repelButton(pointerX, pointerY) {
    if (baseCX === 0 || baseCY === 0) {
      updateBasePosition();
    }
    
    // Calculamos el centro actual basándonos en la traslación acumulada
    const currCX = baseCX + tx;
    const currCY = baseCY + ty;
    
    const dx = currCX - pointerX;
    const dy = currCY - pointerY;
    const distance = Math.hypot(dx, dy);
    
    const R = 135; // Radio de repulsión de la barrera (en píxeles)
    
    if (distance < R) {
      // Desactivamos transición para que la repulsión física sea instantánea y no se pueda clickear
      btnNo.style.transition = 'none';
      
      const ux = distance === 0 ? 0 : dx / distance;
      const uy = distance === 0 ? -1 : dy / distance;
      
      // Intentar colocar el botón en el borde del círculo de la barrera
      const targetCX = pointerX + ux * R;
      const targetCY = pointerY + uy * R;
      
      // Obtener dimensiones actuales del botón para evitar salirse de la pantalla
      const btnRect = btnNo.getBoundingClientRect();
      const btnWidth = btnRect.width || 120;
      const btnHeight = btnRect.height || 50;
      const padding = 20;
      
      const minX = padding + btnWidth / 2;
      const maxX = window.innerWidth - padding - btnWidth / 2;
      const minY = padding + btnHeight / 2;
      const maxY = window.innerHeight - padding - btnHeight / 2;
      
      let clampedX = Math.max(minX, Math.min(maxX, targetCX));
      let clampedY = Math.max(minY, Math.min(maxY, targetCY));
      
      // Si fue atrapado contra la pared, corregir analíticamente su posición deslizándose tangencialmente
      const distClamped = Math.hypot(clampedX - pointerX, clampedY - pointerY);
      if (distClamped < R) {
        const xDiff = Math.abs(targetCX - clampedX);
        const yDiff = Math.abs(targetCY - clampedY);
        
        if (xDiff > yDiff && xDiff > 0.1) {
          // El botón chocó en los límites de X. Mover en Y para intentar mantener la distancia R
          const remY2 = R * R - (clampedX - pointerX) * (clampedX - pointerX);
          if (remY2 >= 0) {
            const remY = Math.sqrt(remY2);
            const sign = uy >= 0 ? 1 : -1;
            clampedY = pointerY + sign * remY;
            clampedY = Math.max(minY, Math.min(maxY, clampedY));
          }
        } else if (yDiff > 0.1) {
          // El botón chocó en los límites de Y. Mover en X
          const remX2 = R * R - (clampedY - pointerY) * (clampedY - pointerY);
          if (remX2 >= 0) {
            const remX = Math.sqrt(remX2);
            const sign = ux >= 0 ? 1 : -1;
            clampedX = pointerX + sign * remX;
            clampedX = Math.max(minX, Math.min(maxX, clampedX));
          }
        }
      }
      
      // Actualizamos la traslación acumulada tx/ty
      tx = clampedX - baseCX;
      ty = clampedY - baseCY;
      
      btnNo.style.transform = `translate(${tx}px, ${ty}px)`;
      
      // Feedback sonoro y táctil regulado (máximo 1 vez cada 350ms)
      const now = Date.now();
      if (now - lastSoundTime > 350) {
        playBubbleSound();
        if (navigator.vibrate) {
          navigator.vibrate(30);
        }
        lastSoundTime = now;
        createBurst(clampedX, clampedY, 5);
      }
    } else {
      // IMPORTANTE: Si sale del rango de la barrera, ya NO vuelve al origen.
      // Se queda donde se quedó. Mantenemos el estilo de transformación actual.
      btnNo.style.transition = 'none';
    }
  }

  // Escuchar movimientos del mouse para repulsión
  window.addEventListener('mousemove', (e) => {
    if (!cardProposal.classList.contains('active')) return;
    repelButton(e.clientX, e.clientY);
  });

  // Escuchar toques en smartphones
  const handleTouchNo = (e) => {
    if (!cardProposal.classList.contains('active')) return;
    e.preventDefault();
    const touch = e.touches[0] || e.changedTouches[0];
    repelButton(touch.clientX, touch.clientY);
  };

  btnNo.addEventListener('touchstart', handleTouchNo, { passive: false });
  btnNo.addEventListener('touchmove', handleTouchNo, { passive: false });
  
  // Prevenir clicks accidentales o foco de teclado
  btnNo.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    repelButton(window.innerWidth / 2, window.innerHeight / 2);
  });
  btnNo.addEventListener('focus', () => {
    repelButton(window.innerWidth / 2, window.innerHeight / 2);
  });

  // --- 4. COMPORTAMIENTO DEL BOTÓN "SÍ" ---
  btnYes.addEventListener('click', (e) => {
    playChimeSound();
    
    const rect = btnYes.getBoundingClientRect();
    createBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 60);
    
    setTimeout(() => createBurst(window.innerWidth * 0.2, window.innerHeight * 0.3, 30), 200);
    setTimeout(() => createBurst(window.innerWidth * 0.8, window.innerHeight * 0.3, 30), 400);

    cardProposal.classList.add('card-zoom-in');
    
    // Ocultar propuesta y mostrar loading box en medio de la pantalla
    setTimeout(() => {
      cardProposal.classList.remove('active', 'card-zoom-in');
      cardProposal.classList.add('hidden');
      
      loadingOverlay.classList.add('active');
    }, 1000);

    // Ocultar loading box y mostrar formulario de suscripción
    setTimeout(() => {
      loadingOverlay.classList.remove('active');
      
      cardPayment.classList.remove('hidden');
      cardPayment.classList.add('active');
      
      // Permitir el scroll vertical en la tarjeta de suscripción
      setScrollable(true);
      
      // Medir la base de nuevo por si cambió la interfaz al mostrar la tarjeta
      updateBasePosition();
      
      // Autoenfocar el primer campo del nuevo formulario
      document.getElementById('card-first-name').focus();
    }, 3000);
  });

  // --- 5. ENMASCARAMIENTO Y FORMATEO DEL FORMULARIO DE PAGO FALSO ---
  
  // Formatear Número de Tarjeta: XXXX XXXX XXXX XXXX
  inputCardNumber.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\D/g, ''); // Eliminar todo lo que no sea dígito
    
    // Detección graciosa de franquicias
    if (value.startsWith('4')) {
      cardBrandIcon.textContent = 'Visa';
    } else if (value.startsWith('5')) {
      cardBrandIcon.textContent = 'MC';
    } else if (value.startsWith('3')) {
      cardBrandIcon.textContent = 'Amex';
    } else {
      cardBrandIcon.textContent = '';
    }
    
    // Agrupar de a 4 caracteres con espacios
    let formattedValue = '';
    for (let i = 0; i < value.length; i++) {
      if (i > 0 && i % 4 === 0) {
        formattedValue += ' ';
      }
      formattedValue += value[i];
    }
    e.target.value = formattedValue;
  });

  // Formatear Fecha de Expiración: MM/AA
  inputCardExpiry.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\D/g, ''); // Eliminar todo lo que no sea número
    
    if (value.length > 2) {
      // Validar mes máximo
      let mm = value.substring(0, 2);
      if (parseInt(mm) > 12) mm = '12';
      if (parseInt(mm) === 0) mm = '01';
      
      e.target.value = `${mm}/${value.substring(2, 4)}`;
    } else {
      e.target.value = value;
    }
  });

  // Limitar CVV a números
  inputCardCvv.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '');
  });

  // --- 6. PROCESAR SUSCRIPCIÓN FALSA (BOTÓN "SUSCRIBIRSE AHORA") ---
  fakeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // Validar visualmente campos del formulario de suscripción
    const firstName = document.getElementById('card-first-name').value.trim();
    const lastName = document.getElementById('card-last-name').value.trim();
    const email = document.getElementById('card-email').value.trim();
    const number = inputCardNumber.value.trim();
    const expiry = inputCardExpiry.value.trim();
    const cvv = inputCardCvv.value.trim();
    const agree = document.getElementById('card-agree').checked;

    if (!firstName || !lastName || !email || number.length < 15 || expiry.length < 5 || cvv.length < 3 || !agree) {
      // Pequeño efecto de error (agitar tarjeta)
      cardPayment.style.animation = 'none';
      setTimeout(() => {
        cardPayment.style.animation = 'float 0.3s ease-in-out 2 alternate';
      }, 10);
      
      // Feedback táctil/sonoro rápido de alerta
      if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
      return;
    }

    // Efecto de sonido de moneda
    playCoinSound();
    
    // Crear chispas festivas doradas y rojas en el botón de pago
    const rect = btnPay.getBoundingClientRect();
    createBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 50);

    // Transición a la pantalla de éxito
    cardPayment.classList.remove('active');
    cardPayment.classList.add('hidden');
    
    cardSuccess.classList.remove('hidden');
    cardSuccess.classList.add('active');
    
    // Permitir el scroll en pantalla de éxito también
    setScrollable(true);
    
    // Activar fuegos artificiales de fondo constantes
    isSuccessScreen = true;
    
    // Lanzar ráfagas periódicas de celebración
    const intervalCelebration = setInterval(() => {
      if (!isSuccessScreen) {
        clearInterval(intervalCelebration);
        return;
      }
      const randomX = Math.random() * window.innerWidth;
      const randomY = window.innerHeight * 0.2 + Math.random() * (window.innerHeight * 0.5);
      createBurst(randomX, randomY, 25);
    }, 600);
  });

  // --- 7. BOTÓN VOLVER A EMPEZAR (RESTART) ---
  btnRestart.addEventListener('click', () => {
    isSuccessScreen = false;
    particles = [];
    
    // Desactivar scroll al volver a empezar
    setScrollable(false);
    
    // Resetear formulario
    fakeForm.reset();
    cardBrandIcon.textContent = '';
    
    // Resetear traslaciones físicas acumuladas
    tx = 0;
    ty = 0;
    
    // Devolver botón "NO" a su sitio
    btnNo.style.transition = 'transform 0.5s cubic-bezier(0.25, 1, 0.5, 1)';
    btnNo.style.transform = 'translate(0px, 0px)';
    btnNo.textContent = "No 😅";
    
    // Volver a la pantalla 1
    cardSuccess.classList.remove('active');
    cardSuccess.classList.add('hidden');
    
    cardProposal.classList.remove('hidden');
    cardProposal.classList.add('active');
    
    // Medir la base por si acaso
    setTimeout(updateBasePosition, 100);
    
    // Sonido suave
    playBubbleSound();
  });
});
