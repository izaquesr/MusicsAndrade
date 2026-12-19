/* ───────────── Configurações ───────────── */
const WHATSAPP_NUMERO = '5511977719678';

/* ───────────── NAV ───────────── */
const navbar = document.getElementById('navbar');
const progressBar = document.getElementById('scrollProgress');
const toTopBtn = document.getElementById('toTop');
let lastY = window.scrollY;
let ticking = false;

function onScroll() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;

    navbar.classList.toggle('scrolled', y > 40);
    progressBar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    toTopBtn.classList.toggle('show', y > 700);

    // esconde o menu ao rolar para baixo e mostra ao rolar para cima
    const menuAberto = document.body.style.overflow === 'hidden';
    if (!menuAberto) {
        if (y > lastY + 6 && y > 320) navbar.classList.add('nav-hidden');
        else if (y < lastY - 6 || y <= 320) navbar.classList.remove('nav-hidden');
    }
    lastY = y;
    ticking = false;
}
window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
}, { passive: true });
onScroll();

toTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// mostra o menu quando alguém foca nele pelo teclado
navbar.addEventListener('focusin', () => navbar.classList.remove('nav-hidden'));

/* ───────────── MENU MOBILE ───────────── */
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');

function setMenu(open) {
    hamburger.classList.toggle('open', open);
    mobileMenu.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', String(open));
    hamburger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    document.body.style.overflow = open ? 'hidden' : '';
}
hamburger.addEventListener('click', () => setMenu(!mobileMenu.classList.contains('open')));
mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mobileMenu.classList.contains('open')) {
        setMenu(false);
        hamburger.focus();
    }
});
window.matchMedia('(min-width: 769px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

/* ───────────── LINK ATIVO NO MENU (conforme a seção visível) ───────────── */
(function () {
    if (!('IntersectionObserver' in window)) return;
    const links = Array.from(document.querySelectorAll('.nav-links a'));
    const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver(entries => {
        entries.forEach(e => {
            if (!e.isIntersecting) return;
            links.forEach(a => a.classList.remove('active'));
            const link = map.get(e.target.id);
            if (link) link.classList.add('active');
        });
    }, { rootMargin: '-45% 0px -50% 0px' });
    document.querySelectorAll('main > section').forEach(s => spy.observe(s));
})();

/* ───────────── ANIMAÇÃO DE ENTRADA ───────────── */
(function () {
    const els = document.querySelectorAll('.reveal, .stagger');
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Depois que a animação termina, tira as classes de entrada para
    // que os efeitos de hover (e seus tempos) voltem ao normal.
    function limpar(el) {
        setTimeout(() => {
            el.classList.remove('reveal', 'reveal-delay-1', 'reveal-delay-2', 'reveal-delay-3', 'reveal-delay-4');
        }, 2200);
    }

    function contar(el) {
        const alvo = parseInt(el.dataset.count, 10);
        if (reduzir || isNaN(alvo)) return;
        const dur = 1400, ini = performance.now() + 700; // espera o selo aparecer
        el.textContent = '0';
        (function passo(t) {
            const k = Math.max(0, Math.min(1, (t - ini) / dur));
            el.textContent = Math.round(alvo * (1 - Math.pow(1 - k, 3)));
            if (k < 1) requestAnimationFrame(passo);
        })(performance.now());
    }

    function mostrar(el) {
        el.classList.add('visible');
        el.querySelectorAll('[data-count]').forEach(contar);
        limpar(el);
    }

    if (!('IntersectionObserver' in window)) { els.forEach(mostrar); return; }
    const observer = new IntersectionObserver(entries => {
        entries.forEach(e => {
            if (e.isIntersecting) { mostrar(e.target); observer.unobserve(e.target); }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    els.forEach(el => observer.observe(el));
})();

/* ───────────── CARROSSEL — spotlight central ───────────── */
(function () {
    const viewport = document.getElementById('carouselViewport');
    const track = document.getElementById('carouselTrack');
    const dotsWrap = document.getElementById('carouselDots');
    const slides = Array.from(track.querySelectorAll('.slide'));
    if (!slides.length) return;

    let current = 0;
    let translate = 0;
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startTranslate = 0;

    const countEl = document.getElementById('carouselCount');
    const pad = n => String(n).padStart(2, '0');

    slides.forEach((s, i) => {
        s.setAttribute('role', 'group');
        s.setAttribute('aria-roledescription', 'slide');
        s.setAttribute('aria-label', (i + 1) + ' de ' + slides.length);
    });

    /* Bolinhas */
    slides.forEach((_, i) => {
        const d = document.createElement('button');
        d.type = 'button';
        d.className = 'dot';
        d.setAttribute('aria-label', 'Ir para a foto ' + (i + 1));
        d.addEventListener('click', () => { pausar(); goTo(i); });
        dotsWrap.appendChild(d);
    });
    const dots = Array.from(dotsWrap.children);

    /* Limites do deslocamento (não deixa sobrar espaço vazio nas pontas) */
    function limits() {
        const cs = getComputedStyle(viewport);
        const contentW = viewport.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const last = slides[slides.length - 1];
        const trackW = last.offsetLeft + last.offsetWidth;
        return { contentW, min: Math.min(0, contentW - trackW), max: 0 };
    }

    function translateFor(index) {
        const { contentW, min, max } = limits();
        const s = slides[index];
        const target = contentW / 2 - (s.offsetLeft + s.offsetWidth / 2);
        return Math.max(min, Math.min(max, target));
    }

    function apply(t) {
        translate = t;
        track.style.transform = 'translateX(' + t + 'px)';
    }

    function goTo(idx) {
        current = ((idx % slides.length) + slides.length) % slides.length;
        slides.forEach((s, i) => s.classList.toggle('active', i === current));
        dots.forEach((d, i) => {
            d.classList.toggle('active', i === current);
            if (i === current) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
        });
        apply(translateFor(current));
        if (countEl) countEl.textContent = pad(current + 1) + ' / ' + pad(slides.length);
    }

    /* Troca automática: pausa com mouse/foco/arrasto e quando o usuário interage */
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const section = document.getElementById('carrossel');
    let hover = false, focado = false, visivel = false, pausaAte = 0;
    function pausar(ms) { pausaAte = Date.now() + (ms || 12000); }
    if (!reduzir) {
        setInterval(() => {
            if (hover || focado || dragging || !visivel || document.hidden || Date.now() < pausaAte) return;
            goTo(current + 1);
        }, 5000);
        viewport.addEventListener('mouseenter', () => { hover = true; });
        viewport.addEventListener('mouseleave', () => { hover = false; });
        section.addEventListener('focusin', () => { focado = true; });
        section.addEventListener('focusout', () => { focado = false; });
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(es => { visivel = es[0].isIntersecting; }, { threshold: 0.35 }).observe(section);
        }
    }

    document.getElementById('prevBtn').addEventListener('click', () => { pausar(); goTo(current - 1); });
    document.getElementById('nextBtn').addEventListener('click', () => { pausar(); goTo(current + 1); });

    /* Teclado */
    viewport.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); pausar(); goTo(current - 1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); pausar(); goTo(current + 1); }
    });

    /* Arrastar (mouse, toque e caneta) */
    track.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        dragging = true;
        moved = false;
        pausar();
        startX = e.clientX;
        startTranslate = translate;
    });

    track.addEventListener('pointermove', e => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        if (!moved && Math.abs(dx) > 6) {
            moved = true;
            track.classList.add('dragging');
            try { track.setPointerCapture(e.pointerId); } catch (_) { }
        }
        if (moved) apply(startTranslate + dx);
    });

    function endDrag(e) {
        if (!dragging) return;
        dragging = false;
        track.classList.remove('dragging');
        if (!moved) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 40) goTo(dx < 0 ? current + 1 : current - 1);
        else goTo(current);
        // impede que o "click" que vem logo após o arrasto selecione um slide
        setTimeout(() => { moved = false; }, 0);
    }
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);

    /* Clicar numa foto lateral a traz para o centro */
    slides.forEach((s, i) => s.addEventListener('click', () => { if (!moved) { pausar(); goTo(i); } }));

    /* Reposiciona ao redimensionar e quando as imagens terminam de carregar */
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            track.style.transition = 'none';
            goTo(current);
            requestAnimationFrame(() => { track.style.transition = ''; });
        }, 120);
    });

    requestAnimationFrame(() => requestAnimationFrame(() => goTo(0)));
})();

/* ───────────── CARDS DE INSTRUMENTO → pré-seleciona no formulário ───────────── */
document.querySelectorAll('[data-instrumento]').forEach(card => {
    card.addEventListener('click', () => {
        const select = document.getElementById('instrumento');
        select.value = card.dataset.instrumento;
        clearError(select);
    });
});

/* ───────────── FORMULÁRIO ───────────── */
const form = document.getElementById('matriculaForm');
const campoNome = document.getElementById('nome');
const campoTelefone = document.getElementById('telefone');
const campoInstrumento = document.getElementById('instrumento');
const statusEl = document.getElementById('formStatus');

/* Máscara de telefone: (11) 9999-9999 ou (11) 99999-9999 */
campoTelefone.addEventListener('input', function () {
    const d = this.value.replace(/\D/g, '').slice(0, 11);
    let v = d;
    if (d.length > 10) v = '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    else if (d.length > 6) v = '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    else if (d.length > 2) v = '(' + d.slice(0, 2) + ') ' + d.slice(2);
    else if (d.length > 0) v = '(' + d;
    this.value = v;
});

function showError(field, message) {
    const group = field.closest('.form-group');
    group.classList.add('invalid');
    field.setAttribute('aria-invalid', 'true');
    document.getElementById(field.id + '-erro').textContent = message;
}
function clearError(field) {
    const group = field.closest('.form-group');
    group.classList.remove('invalid');
    field.removeAttribute('aria-invalid');
    document.getElementById(field.id + '-erro').textContent = '';
}
[campoNome, campoTelefone, campoInstrumento].forEach(f => {
    f.addEventListener('input', () => clearError(f));
    f.addEventListener('change', () => clearError(f));
});

function telefoneValido(valor) {
    const d = valor.replace(/\D/g, '');
    if (d.length !== 10 && d.length !== 11) return false;
    if (d[0] === '0') return false;
    if (d.length === 11 && d[2] !== '9') return false;
    return true;
}

form.addEventListener('submit', e => {
    e.preventDefault();
    statusEl.textContent = '';

    const nome = campoNome.value.trim();
    const telefone = campoTelefone.value.trim();
    const instrumento = campoInstrumento.value;

    let primeiroErro = null;
    if (nome.length < 2) {
        showError(campoNome, 'Por favor, informe seu nome.');
        primeiroErro = primeiroErro || campoNome;
    }
    if (!telefoneValido(telefone)) {
        showError(campoTelefone, 'Informe um telefone válido com DDD, ex.: (11) 99999-9999.');
        primeiroErro = primeiroErro || campoTelefone;
    }
    if (!instrumento) {
        showError(campoInstrumento, 'Selecione o instrumento de interesse.');
        primeiroErro = primeiroErro || campoInstrumento;
    }
    if (primeiroErro) { primeiroErro.focus(); return; }

    const msg = encodeURIComponent(
        'Olá! Tenho interesse em aulas de música na Musics Andrade! 🎵\n\n' +
        '*Nome:* ' + nome + '\n*Telefone:* ' + telefone + '\n*Instrumento:* ' + instrumento + '\n\n' +
        'Gostaria de saber mais sobre as aulas e valores. 😊'
    );
    const url = 'https://wa.me/' + WHATSAPP_NUMERO + '?text=' + msg;

    statusEl.textContent = 'Abrindo o WhatsApp…';
    const win = window.open(url, '_blank');
    // se o navegador bloquear a nova aba, abre na mesma
    if (win) win.opener = null;
    else window.location.href = url;
});

/* ───────────── RODAPÉ: ano atual ───────────── */
document.getElementById('anoAtual').textContent = new Date().getFullYear();
