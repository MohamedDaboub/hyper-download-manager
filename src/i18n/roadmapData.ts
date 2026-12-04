import { Language } from './types';

export interface MilestoneFeature {
  name: string;
  done: boolean;
  desc: string;
}

export interface RoadmapMilestone {
  version: string;
  title: string;
  targetDate: string;
  status: 'completed' | 'in_progress' | 'planned' | 'vision';
  description: string;
  iconName: string;
  tags: string[];
  features: MilestoneFeature[];
}

export const AR_MILESTONE_DATA: Record<string, { title: string; targetDate: string; desc: string }> = {
  'v0.2.0': {
    title: 'الإصدار v0.2.0 — مرونة جميع الشبكات والتحديث الليلي التلقائي',
    targetDate: 'ديسمبر 2026',
    desc: 'إصدار عام موثوق للشبكات الضعيفة والفايبر: استرداد تلقائي 30 مرة، مهلات متكيفة، فحص سرعة CDN حقيقي، جدولة ليلية محكمة، وتحديثات تلقائية ليلية ورسمية عبر GitHub.',
  },
  'v1.0': {
    title: 'الأساسات البرمجية عالية الأداء',
    targetDate: 'أكتوبر 2026',
    desc: 'جوهر محرك التنزيل غير المتزامن بلغة Rust، كتابة مباشرة على القرص دون تداخل مؤشرات الملفات، تخزين متين عبر SQLite WAL وواجهة React 19 حديثة.',
  },
  'v1.1': {
    title: 'استمرارية التنزيل واستعادة الاتصال الذكية',
    targetDate: 'نوفمبر 2026',
    desc: 'استئناف فوري للتنزيلات المتوقفة، وتكيّف ديناميكي لسرعة التدفقات مع خوارزمية AIMD لمنع الحظر.',
  },
  'v1.2': {
    title: 'التحقق التلقائي والنزاهة الرقمية والتشفير',
    targetDate: 'ديسمبر 2026',
    desc: 'مطابقة تلقائية وتلقين لبصمات SHA-256، كشف تجزئات MD5/ETag وشهادات التوقيع الرقمي minisign.',
  },
  'v1.3': {
    title: 'المعاينة الحية للوسائط وتشغيل الفيديو المستمر',
    targetDate: 'يناير 2027',
    desc: 'معاينة فورية لملفات MP4/MKV أثناء التنزيل مع منح الأولوية لترويسة moov atom، وتكامل مشغل خارجي.',
  },
  'v1.4': {
    title: 'محرك القواعد المتقدمة وأتمتة مسارات التنزيل',
    targetDate: 'فبراير 2027',
    desc: 'أتمتة ذكية تعتمد على النطاق والامتداد والحجم لإعادة توجيه الملفات، تحديد الأولويات وتشغيل السكربتات.',
  },
  'v1.5': {
    title: 'خلاصات RSS والمجلدات المراقبة التلقائية',
    targetDate: 'مارس 2027',
    desc: 'مراقبة مستمرة لمجلدات الإسقاط المحلية وخلاصات التورنت/البودكاست وبدء التنزيل الذاتي دون تدخل.',
  },
  'v1.6': {
    title: 'المزامنة السحابية مع Rclone والنسخ الاحتياطي',
    targetDate: 'أبريل 2027',
    desc: 'رفع تلقائي للملفات المكتملة إلى خدمات السحاب (Google Drive, OneDrive, Mega, S3) وتفريغ مساحة القرص.',
  },
  'v1.7': {
    title: 'خدمات Debrid ومحولات روابط الاستضافة المميزة',
    targetDate: 'مايو 2027',
    desc: 'فك قيود مواقع الاستضافة مثل 1fichier و Rapidgator عبر Real-Debrid و AllDebrid بحسابات مدمجة.',
  },
  'v1.8': {
    title: 'تكامل الوسائط العالمية مع yt-dlp و FFMpeg',
    targetDate: 'يونيو 2027',
    desc: 'تنزيل الفيديوهات والصوتيات بأعلى دقة 4K من يوتيوب، تويتش، تيك توك وتويتر مع دمج الصوت والصورة تلقائياً.',
  },
  'v1.9': {
    title: 'واجهة API v2 الموسعة وخادم الالتقاط المحلي',
    targetDate: 'يوليو 2027',
    desc: 'خادم محلي عالي الأداء مع مقاييس OpenAPI، واجهة تحكم برمجية وتكامل مع مشغلات التطبيقات الخارجية.',
  },
  'v1.10': {
    title: 'امتداد المتصفح الأصلي ومراسلة Native Messaging',
    targetDate: 'أغسطس 2027',
    desc: 'امتداد مخصص لمتصفحات Chrome و Edge و Firefox مع اتصال ثنائي أصلي عالي السرعة دون حظر.',
  },
  'v1.11': {
    title: 'الفحص الأمني المتكامل ومضادات الفيروسات المزدوجة',
    targetDate: 'سبتمبر 2027',
    desc: 'فحص مسبق ضد البرمجيات الخبيثة مع Windows Defender وتكامل VirusTotal للتحقق من السمعة الرقمية.',
  },
  'v1.12': {
    title: 'فحص الأرشيفات والفك التلقائي الذكي للملفات',
    targetDate: 'أكتوبر 2027',
    desc: 'فحص محتويات ملفات ZIP و RAR و 7z دون تحميلها بالكامل مع حماية فائقة من هجمات Zip-Bomb و Zip-Slip.',
  },
  'v1.13': {
    title: 'أداة HUD العائمة وشاشة المراقبة على سطح المكتب',
    targetDate: 'نوفمبر 2027',
    desc: 'أداة شفافة أنيقة طافية على شاشة النظام تعرض سرعة التنزيل والتحكم السريع بالسحب والإفلات.',
  },
  'v1.14': {
    title: 'بروتوكولات التنزيل الموسعة (FTP, FTPS, SFTP, S3)',
    targetDate: 'ديسمبر 2027',
    desc: 'دعم كامل لبروتوكولات نقل الملفات المشفرة مع تقسيم النطاقات الجزئية وتوثيق المفاتيح العمومية.',
  },
  'v1.15': {
    title: 'تحسينات الأنظمة الضعيفة وخوارزمية سرقة المهام',
    targetDate: 'يناير 2028',
    desc: 'خوارزمية Work-Stealing لمنع تجمد التنزيل عند 99%، وضبط استهلاك الذاكرة العشوائية والمعالج للأجهزة الاقتصادية.',
  },
  'v1.16': {
    title: 'الشبكات المتقدمة: DoH والتوجيه عبر PAC و IPv6',
    targetDate: 'فبراير 2028',
    desc: 'استعلامات DNS مشفرة عبر HTTPS، واختيار المسار الأسرع بفضل خوارزمية Happy Eyeballs RFC 8305.',
  },
  'v1.17': {
    title: 'مجموعات التنزيل والفرز التلقائي وقوائم الروابط',
    targetDate: 'مارس 2028',
    desc: 'تنظيم التنزيلات في مجموعات متخصصة وحفظ قوائم الروابط الدفعية دون تنزيلها الفوري لتوفير الباقة.',
  },
  'v1.18': {
    title: 'إلغاء قيود مسارات ويندوز 260 حرفاً وحماية القرص',
    targetDate: 'أبريل 2028',
    desc: 'دعم كامل للمسارات الطويلة جداً بتنسيق UNC وتطبيق سمة Mark-of-the-Web (Zone.Identifier) لضمان الأمان.',
  },
  'v1.19': {
    title: 'التخزين السحابي وحاويات S3 و MinIO والنسخ الاحتياطي',
    targetDate: 'مايو 2028',
    desc: 'تنزيل ورفع متوازي مع حاويات التخزين السحابي مع توقيع AWS SigV4 ودعم الاسترجاع متعدد المناطق.',
  },
  'v1.20': {
    title: 'متصفح وحدات التخزين الشبكية NAS و SFTP و WebDAV',
    targetDate: 'يونيو 2028',
    desc: 'استعراض مجلدات أجهزة التخزين الشبكي Synology و QNAP و TrueNAS وتنزيل مجلدات كاملة بنقرة واحدة.',
  },
  'v1.21': {
    title: 'محرك BitTorrent الهجين والتنزيل المشترك HTTP+P2P',
    targetDate: 'يوليو 2028',
    desc: 'محرك تورنت مدمج خفيف الوزن بلغة Rust لتحليل ملفات .torrent وروابط الماغنت والتحميل المشترك.',
  },
  'v1.22': {
    title: 'محرك BitTorrent الند للند الكامل و DHT و PEX',
    targetDate: 'أغسطس 2028',
    desc: 'تتبع بروتوكول BEP 15 UDP، شبكة Kademlia DHT، وضع التشغيل المتسلسل وضبط نسبة المشاركة (Ratio).',
  },
  'v1.23': {
    title: 'إدارة الهوية ورموز الأمان وسجل التدقيق المحمي',
    targetDate: 'سبتمبر 2028',
    desc: 'توليد رموز أمان بنطاقات مخصصة، وسجل تدقيق للعمليات الحساسة مقاوم للتلاعب.',
  },
  'v1.24': {
    title: 'المصادقة الثنائية 2FA TOTP وتطبيق الهاتف الذكي',
    targetDate: 'أكتوبر 2028',
    desc: 'حماية لوحة التحكم برمز زمني متجدد RFC 6238 مع تطبيق ويب للهاتف الذكي PWA بدون إنترنت.',
  },
  'v1.25': {
    title: 'المراقبة المتقدمة ومقاييس Prometheus و HAR',
    targetDate: 'نوفمبر 2028',
    desc: 'لوحة تشخيص حية لصحة مواقع الاستضافة، تصدير مقاييس OpenMetrics وتتبع سجلات شبكية منقحة.',
  },
  'v1.26': {
    title: 'سلسلة الثقة البرمجية و SBOM و SLSA و Authenticode',
    targetDate: 'ديسمبر 2028',
    desc: 'بيان البرمجيات CycloneDX 1.5، تدقيق خلو الثغرات cargo-deny، توثيق SLSA v1.0 وتوقيع كودي معتمد.',
  },
  'v2.0': {
    title: 'الإصدار الشامل والمحرك الموزع المستقبلي',
    targetDate: '2029',
    desc: 'تكامل كامل لمحرك التنزيل فائق الأداء مع واجهات برمجية مجمدة ووثائق نهائية وشهادات استقرار موثقة.',
  },
};

export function getRoadmapMilestones(lang: Language): RoadmapMilestone[] {
  const isFr = lang === 'fr';
  const isEs = lang === 'es';
  const isAr = lang === 'ar';

  const milestones: RoadmapMilestone[] = [
    {
      version: 'v0.2.0',
      title: isFr
        ? 'Release v0.2.0 — Résilience Tout Réseau & Auto-Updater Nightly'
        : isEs
          ? 'Versión v0.2.0 — Resiliencia Todo Tipo de Red y Auto-Updater Nightly'
          : 'Release v0.2.0 — All-Network Resilience & Nightly Auto-Updater',
      targetDate: isFr ? 'Décembre 2026 (Actuelle)' : isEs ? 'Diciembre 2026 (Actual)' : 'December 2026 (Current)',
      status: 'completed',
      description: isFr
        ? 'Version majeure de production pensée pour aller jusqu\'à 100% sur connexions faibles, instables ou fibre : 30 tentatives adaptatives, timeouts étendus, bascule miroirs, benchmark réel CDN et détection automatique des versions Nightly & Releases GitHub.'
        : isEs
          ? 'Versión de producción diseñada para completar al 100% tanto en redes débiles como en fibra: 30 reintentos adaptativos, timeouts extendidos, test CDN real y auto-actualización Nightly y Release desde GitHub.'
          : 'Production release engineered to reach 100% completion across weak, unstable, or fiber networks: 30 adaptive retries, extended timeouts, mirror failover, genuine CDN benchmark, and automatic GitHub Nightly & Release updates.',
      iconName: 'sparkles',
      tags: ['v0.2.0 Current', 'Weak & Fiber Net', 'Nightly Updater', 'Real CDN Test', 'Night Queue'],
      features: [
        {
          name: isFr
            ? 'Moteur Adaptatif Connexions Faibles, Instables & Fibre'
            : isEs
              ? 'Motor Adaptativo para Redes Débiles, Inestables y Fibra'
              : 'Adaptive Engine for Weak, Unstable & Fiber Connections',
          done: true,
          desc: isFr
            ? 'Jusqu\'à 30 reconnexions par segment, connect timeout >= 25s, lecture étendue (45-90s), démarrage décalé 35ms et validation stricte à 100% avant finalisation.'
            : isEs
              ? 'Hasta 30 reintentos por segmento, timeout >= 25s, lectura adaptativa (45-90s) y validación estricta al 100%.'
              : 'Up to 30 retries per segment, >= 25s connect timeout, adaptive 45-90s read stall timeouts, 35ms stream stagger, and strict 100% verification guard.',
        },
        {
          name: isFr
            ? 'Système de Mise à Jour Automatique Nightly & Stable (GitHub)'
            : isEs
              ? 'Auto-Actualización Nightly y Estable vía GitHub'
              : 'GitHub Nightly & Stable Auto-Updater',
          done: true,
          desc: isFr
            ? 'Détection automatique au lancement et dans les réglages dès qu\'une nouvelle version Nightly ou Release apparaît sur GitHub, avec téléchargement et installation en 1 clic.'
            : isEs
              ? 'Detección automática al iniciar cuando se publica una nueva build Nightly o Release en GitHub con instalación en 1 clic.'
              : 'Automatic startup & Settings detection of new Nightly builds and official GitHub Releases with 1-click installer launch.',
        },
        {
          name: isFr
            ? 'Planificateur Nocturne & Gestionnaire de File d\'Attente (15s)'
            : isEs
              ? 'Programador Nocturno y Gestor de Cola Automático'
              : 'Night Scheduler & Strict Queue Slot Manager',
          done: true,
          desc: isFr
            ? 'Boucle de supervision automatique démarrant les fichiers en attente dès qu\'un slot ou la fenêtre horaire nocturne s\'ouvre.'
            : isEs
              ? 'Bucle continuo cada 15s que respeta la ventana nocturna y el límite de descargas simultáneas.'
              : 'Background 15s supervisor enforcing night schedule windows and max concurrent download slots.',
        },
        {
          name: isFr
            ? 'Test Réseau CDN Réel & Calibration Multi-Flux'
            : isEs
              ? 'Test de Red CDN Real y Calibración Multi-Flujo'
              : 'Genuine CDN Benchmark & Multi-Stream Calibration',
          done: true,
          desc: isFr
            ? 'Sondes OVH/Cloudflare/URL perso en temps réel (ping + débit réel 1 à 32 flux + concurrence) sans aucune donnée simulée.'
            : isEs
              ? 'Pruebas reales contra servidores OVH/Cloudflare CDN (1 a 32 flujos y concurrencia) sin datos ficticios.'
              : 'Live OVH/Cloudflare/custom URL throughput testing (1-32 sockets & concurrency) with zero synthetic estimates.',
        },
        {
          name: isFr
            ? 'Extension Navigateur v0.2.0 Intégrée (Chrome, Edge & Firefox)'
            : isEs
              ? 'Extensión de Navegador v0.2.0 Integrada (Chrome, Edge y Firefox)'
              : 'Bundled Browser Extension v0.2.0 (Chrome, Edge & Firefox)',
          done: true,
          desc: isFr
            ? 'Exportation en 1 clic depuis l\'app avec port & jeton préconfigurés, transfert des cookies, sniffer HLS/DASH en lot et paquets .zip publiés dans la Release.'
            : isEs
              ? 'Exportación en 1 clic con puerto y token preconfigurados, transferencia de cookies, sniffer HLS/DASH en lote y archivos .zip en la Release.'
              : 'One-click export with preconfigured port & token, session cookie forwarding, batch HLS/DASH sniffer, and release ZIP bundles.',
        },
        {
          name: isFr
            ? 'Stabilité Windows & Persistance SQLite WAL'
            : isEs
              ? 'Estabilidad Windows y Persistencia SQLite WAL'
              : 'Windows Stability & SQLite WAL Reliability',
          done: true,
          desc: isFr
            ? 'Suppression des flashs CMD (CREATE_NO_WINDOW), mutex parking_lot anti-panic, thread keep-awake dédié et upsert dynamique des segments.'
            : isEs
              ? 'Sin ventanas CMD ocultas, mutex sin pánicos y guardado transaccional de segmentos dinámicos.'
              : 'Zero hidden PowerShell/Defender console flashes, panic-free parking_lot mutexes, dedicated keep-awake thread, and dynamic segment checkpoints.',
        },
      ],
    },
    {
      version: 'v1.0',
      title: isFr ? 'Les Fondations Haute Performance' : 'High-Performance Foundations',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Cœur du moteur de téléchargement en Rust, écriture directe sur disque sans curseur partagé, persistance transactionnelle SQLite et interface réactive React 19.'
        : 'Rust async engine core, direct-to-disk writing with zero shared file cursor contention, SQLite WAL persistence, and React 19 UI.',
      iconName: 'zap',
      tags: ['Rust', 'Tauri v2', 'React 19', 'SQLite WAL', 'SHA-256'],
      features: [
        {
          name: isFr ? 'Moteur asynchrone multi-flux (1 à 64 flux)' : 'Multi-stream async engine (1 to 64 streams)',
          done: true,
          desc: isFr
            ? 'Calcul mathématique équilibré des segments contigus sans chevauchement.'
            : 'Even mathematical contiguous segment partitioning without overlaps.',
        },
        {
          name: isFr ? 'Écriture positionnelle directe (PositionalFileWriter)' : 'Direct positional writing (PositionalFileWriter)',
          done: true,
          desc: isFr
            ? 'seek_write sous Windows et write_all_at sous Unix sans verrou de curseur.'
            : 'Windows seek_write and Unix write_all_at with zero cursor locking.',
        },
        {
          name: isFr ? 'Persistance SQLite en mode WAL & Checkpoints' : 'SQLite persistence in WAL mode & Checkpoints',
          done: true,
          desc: isFr
            ? 'Sauvegarde périodique durable et reprise après crash ou interruption.'
            : 'Periodic durable state snapshots with seamless crash and power-loss recovery.',
        },
        {
          name: isFr ? 'Vérification SHA-256 en continu (streaming)' : 'Streaming SHA-256 verification',
          done: true,
          desc: isFr
            ? 'Hachage par blocs de 256 Ko adapté aux fichiers de 12 Go+ sans saturer la RAM.'
            : '256 KB bounded chunked hashing suited for 12GB+ files with zero RAM saturation.',
        },
        {
          name: isFr ? 'Serveur local de capture HTTP (127.0.0.1:9654)' : 'Local HTTP capture server (127.0.0.1:9654)',
          done: true,
          desc: isFr
            ? 'Loopback sécurisé avec jeton Bearer et CORS pour extensions de navigateur.'
            : 'Loopback listener with Bearer token authentication and CORS for browser extensions.',
        },
        {
          name: isFr ? 'Surveillance opt-in du presse-papiers' : 'Opt-in clipboard monitoring',
          done: true,
          desc: isFr
            ? 'Détection transparente des URL HTTP/HTTPS sans conservation d\'historique.'
            : 'Transparent HTTP/HTTPS URL detection without storing clipboard history.',
        },
        {
          name: isFr ? 'Visualiseur de flux interactif (#01 à #64)' : 'Interactive multi-stream visualizer (#01 to #64)',
          done: true,
          desc: isFr
            ? 'Grille d\'avancement reliée aux octets réels reçus par le moteur Rust.'
            : 'Real-time stream grid bound to physical bytes received by Rust workers.',
        },
      ],
    },
    {
      version: 'v1.1',
      title: isFr ? 'Planification, Résilience & Automatisation' : 'Scheduling, Resilience & Automation',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Contrôle complet des plages horaires, sous-dossiers automatiques, résilience HTTP 403 Forbidden et actions post-téléchargement.'
        : 'Granular schedule slots, automatic subfolders, HTTP 403 Forbidden resilience, and post-download actions.',
      iconName: 'check',
      tags: ['Scheduler', 'Automatisation', 'Bande Passante', 'Résilience 403', 'Chime Audio'],
      features: [
        {
          name: isFr ? 'Planificateur horaire dédié (Scheduler)' : 'Dedicated scheduler',
          done: true,
          desc: isFr
            ? 'Créneaux de téléchargement programmés (ex: heures creuses 02h00 - 06h00) avec badge Topbar.'
            : 'Scheduled download time windows (e.g. off-peak 02:00 - 06:00) with Topbar badge.',
        },
        {
          name: isFr ? 'Limitation globale de vitesse asynchrone' : 'Asynchronous global speed limiter',
          done: true,
          desc: isFr
            ? 'Régulateur de bande passante fluide sans bloquer les workers Tokio.'
            : 'Smooth token-bucket rate limiter without blocking Tokio workers.',
        },
        {
          name: isFr ? 'Catégorisation automatique et sous-dossiers' : 'Auto-categorization & subfolders',
          done: true,
          desc: isFr
            ? 'Tri automatique dans Archives/, Vidéos/, Musique/, Documents/, Programmes/ selon l\'extension.'
            : 'Automatic routing to Archives/, Videos/, Music/, Documents/, Programs/ based on extension.',
        },
        {
          name: isFr ? 'Résilience aux erreurs HTTP 403 & Fallback 1 flux' : 'HTTP 403 resilience & 1-stream fallback',
          done: true,
          desc: isFr
            ? 'User-Agent Chrome standard, basculement en 1 flux et modal d\'actualisation de lien expiré.'
            : 'Standard Chrome User-Agent, single-stream fallback, and expired URL refresh dialog.',
        },
        {
          name: isFr ? 'Contrôles groupés de file d\'attente' : 'Batch queue controls',
          done: true,
          desc: isFr
            ? 'Démarrer tout, Pause tout et Nettoyer terminés en 1 clic.'
            : 'Start All, Pause All, and Clear Completed in one click.',
        },
        {
          name: isFr ? 'Actions post-téléchargement & Chime sonore' : 'Post-download actions & Audio chime',
          done: true,
          desc: isFr
            ? 'Veille / Extinction automatique du PC et synthétiseur sonore Web Audio.'
            : 'PC Sleep/Shutdown and Web Audio synthesizer notification sound.',
        },
      ],
    },
    {
      version: 'v1.2',
      title: isFr ? 'Résolution Cloud, Anti-50 Ko & Import/Export en Masse' : 'Cloud Resolvers, Anti-50 KB & Batch Import/Export',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Résolveur natif Google Drive, protection contre les faux fichiers HTML de 50 Ko, interception automatique native des téléchargements et import/export par lot.'
        : 'Native Google Drive resolver, anti-50KB HTML trap safeguard, browser automatic interception, and batch URL processing.',
      iconName: 'check',
      tags: ['Google Drive', 'Anti-50 Ko', 'Batch URLs', 'Extension chrome.downloads', 'Export JSON'],
      features: [
        {
          name: isFr ? 'Résolveur natif Google Drive & Contournement antivirus' : 'Native Google Drive resolver',
          done: true,
          desc: isFr
            ? 'Extraction automatique de file ID et résolution des pages de confirmation de 50 Ko (>100 Mo).'
            : 'Auto file ID extraction and virus-scan confirmation bypass for files >100MB.',
        },
        {
          name: isFr ? 'Safeguard Anti-50 Ko & Landing Page HTML' : 'Anti-50 KB Safeguard & HTML detection',
          done: true,
          desc: isFr
            ? 'Détection préalable du Content-Type HTML avec alerte bloquante avant écriture corrompue.'
            : 'Early Content-Type probe blocking corrupt HTML landing page writes.',
        },
        {
          name: isFr ? 'Interception automatique native (chrome.downloads)' : 'Browser interception (chrome.downloads)',
          done: true,
          desc: isFr
            ? 'Annulation du téléchargement lent du navigateur et transmission immédiate à HDM.'
            : 'Cancels slow browser downloads and hands off instantly to HDM.',
        },
        {
          name: isFr ? 'Importation de liens en masse (Batch Importer)' : 'Batch URL Importer',
          done: true,
          desc: isFr
            ? 'Ajout simultané de 1 à 100+ liens par copier-coller ou fichier .txt/.json.'
            : 'Paste or import 1 to 100+ URLs from text/json files.',
        },
        {
          name: isFr ? 'Exportation de la file d\'attente (Sauvegarde)' : 'Queue export (Backup)',
          done: true,
          desc: isFr
            ? 'Exportation JSON complète avec reprise ou copie 1-clic des URLs.'
            : 'Full JSON queue backup with resumption and 1-click URL copy.',
        },
        {
          name: isFr ? 'Guide interactif Cloud & Testeur Google Drive en direct' : 'Cloud guide & Live Google Drive tester',
          done: true,
          desc: isFr
            ? 'Onglet dédié avec outil de conversion et test via le moteur Rust.'
            : 'Built-in converter and real-time probe via Rust engine.',
        },
      ],
    },
    {
      version: 'v1.3',
      title: isFr ? 'Streaming Multimédia, SwissTransfer & Stores Officiels' : 'Media Streaming, SwissTransfer & Store Extensions',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Capture de flux fractionnés HLS (.m3u8), DASH (.mpd), support des hébergeurs SwissTransfer & FileMirage, protocoles distants et packaging des extensions pour stores.'
        : 'HLS (.m3u8) & DASH (.mpd) segmented stream capture, SwissTransfer & FileMirage resolvers, and remote protocol validation.',
      iconName: 'check',
      tags: ['HLS .m3u8', 'DASH .mpd', 'SwissTransfer', 'FileMirage', 'FTP / WebDAV', 'Stores Officiels'],
      features: [
        {
          name: isFr ? 'Moteur de streaming HLS (.m3u8) & Parseur playlists' : 'HLS (.m3u8) streaming & playlist parser',
          done: true,
          desc: isFr
            ? 'Détection des flux Apple HLS, résolution des segments vidéo et concaténation.'
            : 'Detects Apple HLS streams, resolves chunks, and concatenates binary video.',
        },
        {
          name: isFr ? 'Support des flux fractionnés DASH (.mpd)' : 'DASH (.mpd) segmented stream support',
          done: true,
          desc: isFr
            ? 'Parseur XML des SegmentTemplate, BaseURL et détection des chunks m4s.'
            : 'XML parsing of SegmentTemplate, BaseURL, and m4s chunks.',
        },
        {
          name: isFr ? 'Résolveur natif SwissTransfer (Infomaniak)' : 'Native SwissTransfer resolver (Infomaniak)',
          done: true,
          desc: isFr
            ? 'Contournement de la page SPA via l\'API publique et extraction du lien de stockage direct.'
            : 'Bypasses SPA pages via public API and grabs direct storage links.',
        },
        {
          name: isFr ? 'Résolveur FileMirage & Injection Referer' : 'FileMirage resolver & Referer injection',
          done: true,
          desc: isFr
            ? 'Résolution des miroirs directs et ajout de l\'en-tête Referer pour éliminer les erreurs HTTP 403.'
            : 'Mirror link extraction with automatic Referer header to stop 403 errors.',
        },
        {
          name: isFr ? 'Support des protocoles distants (FTP & WebDAV)' : 'Remote protocol validation (FTP & WebDAV)',
          done: true,
          desc: isFr
            ? 'Validation et normalisation des flux ftp:// et webdav:// avec reprise.'
            : 'ftp:// and webdav:// link verification with range resumption.',
        },
        {
          name: isFr ? 'Publication sur Chrome Web Store & Firefox Add-ons' : 'Store packaging for Chrome & Firefox',
          done: true,
          desc: isFr
            ? 'Script de packaging automatisé générant les archives zip officielles prêtes pour soumission.'
            : 'Automated ZIP generator ready for Chrome Web Store and AMO submission.',
        },
      ],
    },
    {
      version: 'v1.4',
      title: isFr ? 'Moteur Hybride BitTorrent & P2P' : 'BitTorrent & P2P Hybrid Engine',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Intégration d\'un moteur torrent natif en Rust ultra-léger sans publicité ni bloatware, avec parsing bencode, magnet universel et téléchargement hybride HTTP + P2P.'
        : 'Ad-free, bloat-free native Rust torrent engine with Bencode parser, universal magnet support, and hybrid HTTP + P2P streaming.',
      iconName: 'check',
      tags: ['BitTorrent', 'P2P', 'Magnet Links', 'Bencode', 'Hybride HTTP+P2P', 'WebSeeds'],
      features: [
        {
          name: isFr ? 'Module BitTorrent natif Rust (torrent.rs & Bencode)' : 'Native Rust BitTorrent module',
          done: true,
          desc: isFr
            ? 'Parseur Bencode sans allocation inutile, validation BTIH 40-hex et 32-Base32.'
            : 'Zero-copy Bencode parser with 40-hex and 32-Base32 BTIH validation.',
        },
        {
          name: isFr ? 'Prise en charge universelle des liens magnet:' : 'Universal magnet: link support',
          done: true,
          desc: isFr
            ? 'Extraction automatique de l\'info-hash, trackers, display name et taille exacte.'
            : 'Automatic extraction of info-hash, trackers, display name, and exact size.',
        },
        {
          name: isFr ? 'Téléchargement hybride HTTP + P2P (WebSeeds BEP 19)' : 'Hybrid HTTP + P2P (WebSeeds BEP 19)',
          done: true,
          desc: isFr
            ? 'Combiner simultanément des sources HTTP et des essaims P2P pour maximiser le débit.'
            : 'Combines HTTP direct links and P2P swarms to maximize bandwidth.',
        },
        {
          name: isFr ? 'Sélection granulaire des fichiers dans les torrents' : 'Granular torrent file tree selection',
          done: true,
          desc: isFr
            ? 'Inspection et affichage de l\'arborescence de fichiers avec bouton direct .torrent.'
            : 'Direct inspection and checkbox file selection from .torrent files.',
        },
        {
          name: isFr ? 'Métriques d\'essaim en direct (Pairs, Seeds, Upload, Ratio)' : 'Live swarm metrics',
          done: true,
          desc: isFr
            ? 'Surveillance temps réel des connexions P2P, vitesse montante et ratio dans l\'interface.'
            : 'Real-time monitoring of seeders, leechers, upload speed, and share ratio.',
        },
      ],
    },
    {
      version: 'v1.5',
      title: isFr ? 'Multi-Miroirs, Metalink RFC 5854, Trait Resolver & Débrideurs' : 'Multi-Mirror Parallel Fetching, Metalink RFC 5854 & Debriders',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Téléchargement simultané depuis plusieurs serveurs miroirs, trait modulaire Resolver avec table d\'alias, et connecteurs débrideurs (Real-Debrid, AllDebrid, Premiumize).'
        : 'Simultaneous downloading across mirror servers, modular Resolver trait, and cloud debrider connectors.',
      iconName: 'check',
      tags: ['Multi-Source', 'Miroirs Redondants', 'Metalink RFC 5854', 'Trait Resolver', 'Real-Debrid', 'AllDebrid'],
      features: [
        {
          name: isFr ? 'Architecture modulaire des résolveurs (resolvers/)' : 'Modular Resolver architecture',
          done: true,
          desc: isFr
            ? 'Trait Resolver Send + Sync avec DirectLink, Resolution et table d\'alias de domaines.'
            : 'Send + Sync Resolver trait with DirectLink, Resolution, and alias table.',
        },
        {
          name: isFr ? 'Moteur Multi-Miroirs (Multi-Source Parallel Fetching)' : 'Multi-Source Parallel Fetching',
          done: true,
          desc: isFr
            ? 'Associer de 2 à 16 serveurs pour le même fichier et répartir dynamiquement les segments.'
            : 'Distributes segments across 2 to 16 mirror servers simultaneously.',
        },
        {
          name: isFr ? 'Parseur de fichiers Metalink (.metalink XML)' : 'Metalink (.metalink XML) parser',
          done: true,
          desc: isFr
            ? 'Extraction automatique RFC 5854 de la liste ordonnée des miroirs et checksums SHA-256.'
            : 'RFC 5854 ordered mirror lists and SHA-256 checksum extraction.',
        },
        {
          name: isFr ? 'Connecteurs Débrideurs Premium (Real-Debrid & AllDebrid)' : 'Premium Debriders (Real-Debrid & AllDebrid)',
          done: true,
          desc: isFr
            ? 'Débridage direct des hébergeurs de fichiers (1fichier, Rapidgator, etc.) avec clé API.'
            : 'Unrestricts commercial hosters via API key.',
        },
      ],
    },
    {
      version: 'v1.6',
      title: isFr ? 'Hébergeurs « Simples » : Liens Directs & API Publiques' : 'Direct Cloud Hosts & Public APIs',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Prise en charge native des clouds et hébergeurs à API publique ou transformations d\'URLs sans captcha.'
        : 'Native resolvers for Dropbox, Pixeldrain, Nextcloud, OneDrive, Yandex Disk, pCloud, Hugging Face, and MediaFire.',
      iconName: 'check',
      tags: ['Dropbox', 'OneDrive', 'Pixeldrain', 'Nextcloud', 'Yandex Disk', 'pCloud', 'MediaFire'],
      features: [
        {
          name: isFr ? 'Résolveurs Dropbox (dl=1), Pixeldrain et Nextcloud' : 'Dropbox (dl=1), Pixeldrain & Nextcloud resolvers',
          done: true,
          desc: isFr
            ? 'Transformation directe de lien pour obtenir le flux binaire sans page HTML.'
            : 'Direct URL rewrite for raw binary streaming without HTML pages.',
        },
        {
          name: isFr ? 'Résolveurs OneDrive, Yandex Disk, pCloud et Hugging Face' : 'OneDrive, Yandex Disk, pCloud & Hugging Face',
          done: true,
          desc: isFr
            ? 'Interrogation des APIs publiques officielles pour récupérer le lien direct haut débit.'
            : 'Official public API calls to fetch unthrottled high-speed links.',
        },
        {
          name: isFr ? 'Résolveurs MediaFire et SourceForge avec sélecteurs CSS' : 'MediaFire & SourceForge HTML extractors',
          done: true,
          desc: isFr
            ? 'Lecture de page HTML avec extraction robuste du bouton de téléchargement.'
            : 'Resilient CSS selector scrapers locating direct download buttons.',
        },
        {
          name: isFr ? 'Badge « ⚡ Résolu par : {id} » et sélecteur de dossiers' : 'Resolver badge & shared folder picker',
          done: true,
          desc: isFr
            ? 'Indicateur visuel sur la carte et sélection granulaire des fichiers dans les répertoires.'
            : 'Visual resolution indicator and file picker for shared cloud folders.',
        },
      ],
    },
    {
      version: 'v1.7',
      title: isFr ? 'Hébergeurs à Attente/Captcha & Comptes Premium' : 'Commercial Hosters, Captchas & Premium Accounts',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Support propre des hébergeurs commerciaux (1fichier, Rapidgator, Turbobit, Nitroflare, XFileSharing) via mode assisté et clés API premium.'
        : 'Commercial hosters (1fichier, Rapidgator, Turbobit, Nitroflare, XFS) with assisted mode and premium API keys.',
      iconName: 'key',
      tags: ['1fichier', 'Rapidgator', 'Turbobit', 'Nitroflare', 'XFileSharing', 'Mode Assisté', 'Trousseau Clés API'],
      features: [
        {
          name: isFr ? 'Mode assisté sans contournement de captcha' : 'Assisted mode without captcha breaking',
          done: true,
          desc: isFr
            ? 'Ouverture de page, compte à rebours visible et capture automatique par l\'extension.'
            : 'Clean page launch with countdown timer and browser extension auto-grab.',
        },
        {
          name: isFr ? 'Résolveurs officiels premium par API' : 'Official premium API resolvers',
          done: true,
          desc: isFr
            ? 'Liaison directe avec compte payant ou clé API pour télécharger sans attente jusqu\'à 16 flux.'
            : 'Direct account linkage for wait-free 16-stream transfers.',
        },
        {
          name: isFr ? 'Résolveur générique XFileSharing (DDownload, Katfile...)' : 'Generic XFileSharing resolver',
          done: true,
          desc: isFr
            ? 'Moteur mutualisé pour tous les hébergeurs basés sur XFS avec limitation 1 flux.'
            : 'Unified connector for XFS-powered hosters with 1-stream rate safety.',
        },
        {
          name: isFr ? 'Trousseau sécurisé de clés API dans les Paramètres' : 'Secure API token keychain in Settings',
          done: true,
          desc: isFr
            ? 'Mémorisation protégée des tokens et sessions dans SQLite et configuration complète dans l\'UI.'
            : 'Protected SQLite session storage and full credentials configuration UI.',
        },
      ],
    },
    {
      version: 'v1.8',
      title: isFr ? 'Hébergeurs Chiffrés : Mega, GoFile, WeTransfer, Cloud Mail.ru' : 'Encrypted Hosts: Mega, GoFile, WeTransfer, Cloud Mail.ru',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Résolveurs haute vitesse pour hébergeurs chiffrés et à jetons dynamiques : dérivation de clé AES-128, déchiffrement d\'attributs Mega, jetons invités GoFile, WeTransfer S3 et Cloud Mail.ru.'
        : 'High-speed resolvers for encrypted and tokenized clouds: Mega AES-128 key derivation, GoFile guest tokens, WeTransfer S3.',
      iconName: 'shield',
      tags: ['Mega AES-128', 'GoFile API v2', 'WeTransfer S3', 'Cloud Mail.ru', '16 Flux'],
      features: [
        {
          name: isFr ? 'Dérivation de clé Mega AES-128-CBC' : 'Mega AES-128-CBC key derivation',
          done: true,
          desc: isFr
            ? 'Extraction de la clé 128-bit, déchiffrement CBC du nom réel du fichier et CDN direct.'
            : 'Extracts 128-bit key, decrypts file attributes, and downloads from direct CDN.',
        },
        {
          name: isFr ? 'Gestion des quotas Mega avec alerte explicite' : 'Mega bandwidth quota handling',
          done: true,
          desc: isFr
            ? 'Détection des plafonds de transfert par IP et message clair sans boucle d\'erreur.'
            : 'Explicit IP transfer limit detection with clear actionable warnings.',
        },
        {
          name: isFr ? 'Résolveur GoFile avec gestion de jeton invité' : 'GoFile resolver with guest token',
          done: true,
          desc: isFr
            ? 'Création automatique de session temporaire via /accounts et interrogation de /contents/{id}.'
            : 'Auto session creation via /accounts and contents query via /contents/{id}.',
        },
        {
          name: isFr ? 'Résolveur WeTransfer avec hash de sécurité' : 'WeTransfer resolver with security hash',
          done: true,
          desc: isFr
            ? 'Résolution des liens courts we.tl et récupération des transferts S3 jusqu\'à 16 connexions.'
            : 'Resolves short we.tl links and streams from S3 across up to 16 connections.',
        },
        {
          name: isFr ? 'Résolveur Cloud Mail.ru multi-flux' : 'Cloud Mail.ru multi-stream resolver',
          done: true,
          desc: isFr
            ? 'API v2 /file et dispatcher de shards Cloclo avec prise en charge intégrale de 16 flux HTTP 206.'
            : 'v2 /file API and Cloclo dispatcher supporting 16 concurrent HTTP 206 streams.',
        },
      ],
    },
    {
      version: 'v1.9',
      title: isFr ? 'Fondations Réseau & Sécurité' : 'Network Hardening & Security Foundations',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Robustesse réseau maximale face aux cas réels : proxys HTTP/SOCKS5, cookies Netscape, arrêt d\'urgence, assainissement strict et contrôle d\'espace disque.'
        : 'HTTP/SOCKS5 proxies, Netscape cookies, emergency stop, strict path sanitization, and disk space pre-check.',
      iconName: 'layers',
      tags: ['Proxy SOCKS5/HTTP', 'Cookies Netscape', 'Arrêt d\'urgence', 'Contrôle Disque', 'Sanitizer Windows'],
      features: [
        {
          name: isFr ? 'Support des proxys HTTP / SOCKS5 et testeur' : 'HTTP & SOCKS5 proxy support',
          done: true,
          desc: isFr
            ? 'Routage transparent configurable avec test de connectivité en direct depuis les paramètres.'
            : 'Transparent traffic routing with real-time latency ping tester.',
        },
        {
          name: isFr ? 'Import de cookies Netscape (cookies.txt)' : 'Netscape cookies import (cookies.txt)',
          done: true,
          desc: isFr
            ? 'Authentification par session de navigateur injectée automatiquement par domaine.'
            : 'Injected browser session authentication per domain.',
        },
        {
          name: isFr ? 'Boutons d\'urgence Arrêter tout & Annuler tout' : 'Emergency Stop All & Cancel All',
          done: true,
          desc: isFr
            ? 'Arrêt instantané de tous les flux actifs et de la file d\'attente en 1 clic.'
            : 'Instant abort for all active network sockets and queue items.',
        },
        {
          name: isFr ? 'Contrôle d\'espace disque & assainissement Windows' : 'Pre-allocation disk check & path sanitizer',
          done: true,
          desc: isFr
            ? 'Protection anti-saturation disque (GetDiskFreeSpaceExW) et neutralisation des erreurs Windows os error 123.'
            : 'GetDiskFreeSpaceExW protection and Windows os error 123 sanitizer.',
        },
      ],
    },
    {
      version: 'v1.10',
      title: isFr ? 'Cœur Découplé, API aria2 JSON-RPC & Mises à Jour Signées' : 'Decoupled Core, aria2 JSON-RPC & Signed Updates',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Séparation modulaire de la bibliothèque centrale hdm-core, compatibilité aria2 et mises à jour cryptographiquement signées par clé Ed25519.'
        : 'hdm-core crate extraction, aria2 RPC compatibility, and Ed25519 cryptographically signed updates.',
      iconName: 'terminal',
      tags: ['hdm-core', 'aria2 JSON-RPC', 'AriaNg', 'Ed25519 dalek'],
      features: [
        {
          name: isFr ? 'Workspace et architecture modulaire découplée (hdm-core)' : 'Decoupled modular core (hdm-core)',
          done: true,
          desc: isFr
            ? 'Le moteur devient une bibliothèque Rust autonome sans dépendance forcée à l\'UI graphique.'
            : 'Standalone Rust engine library with zero required GUI dependencies.',
        },
        {
          name: isFr ? 'Serveur JSON-RPC 2.0 compatible aria2 (AriaNg)' : 'aria2 compatible JSON-RPC 2.0 server',
          done: true,
          desc: isFr
            ? 'Pilotable par toutes les interfaces tierces de l\'écosystème aria2 (POST /jsonrpc, aria2.addUri).'
            : 'Control HDM via AriaNg and ecosystem tools (POST /jsonrpc).',
        },
        {
          name: isFr ? 'Mises à jour automatiques signées cryptographiquement' : 'Ed25519 signed automatic updates',
          done: true,
          desc: isFr
            ? 'Téléchargement et vérification cryptographique des binaires avant application (Ed25519).'
            : 'Cryptographic binary signature verification before installation.',
        },
      ],
    },
    {
      version: 'v1.11',
      title: isFr ? 'WebUI Distante, Mode Daemon, Docker & Webhooks' : 'Remote WebUI, Headless Daemon, Docker & Webhooks',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Piloter HDM à distance sur un NAS (Synology, QNAP, TrueNAS), un serveur dédié ou une seedbox depuis n\'importe quel appareil avec alertes webhooks.'
        : 'Remote headless control for NAS (Synology, QNAP, TrueNAS), seedboxes, and Discord/Telegram webhooks.',
      iconName: 'server',
      tags: ['WebUI Distante', 'Docker multi-arch', 'Daemon Headless', 'Webhooks Discord/Telegram'],
      features: [
        {
          name: isFr ? 'WebUI Réactive embarquée sur le réseau local' : 'Embedded responsive LAN WebUI',
          done: true,
          desc: isFr
            ? 'Dashboard accessible via navigateur web sur GET / et GET /webui avec tableau de bord et ajout à distance.'
            : 'Full web dashboard on GET / and GET /webui with remote queueing.',
        },
        {
          name: isFr ? 'Mode Daemon headless sans affichage graphique' : 'Headless Daemon mode',
          done: true,
          desc: isFr
            ? 'Exécution silencieuse en service d\'arrière-plan sous Linux/Windows.'
            : 'Silent background service on Linux and Windows.',
        },
        {
          name: isFr ? 'Image Docker multi-architectures (amd64 / arm64)' : 'Multi-arch Docker image (amd64 / arm64)',
          done: true,
          desc: isFr
            ? 'Déploiement en 1 ligne sur NAS, Raspberry Pi 4/5 et serveurs distants.'
            : '1-line deployment for NAS, Raspberry Pi 4/5, and dedicated servers.',
        },
        {
          name: isFr ? 'Webhooks de notification (Discord, Telegram)' : 'Notification webhooks (Discord, Telegram)',
          done: true,
          desc: isFr
            ? 'Alertes en direct de fin de téléchargement sur votre smartphone ou serveur Discord.'
            : 'Live push alerts on task completion to Discord and Telegram.',
        },
      ],
    },
    {
      version: 'v1.12',
      title: isFr ? 'Extracteur d\'Archives Sécurisé & Scan Antivirus' : 'Secure Archive Extractor & Local Antivirus Scan',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Décompression automatique post-téléchargement avec protection stricte contre les archives piégées et analyse antivirus locale.'
        : 'Automatic post-download decompression with Zip-Slip protection, multi-part archive reassembly, and antivirus scan.',
      iconName: 'package',
      tags: ['Auto-Extract', 'RAR5 / 7z / ZIP', 'Anti-Zip-Slip', 'Windows Defender / ClamAV'],
      features: [
        {
          name: isFr ? 'Décompression avec protection Zip-Slip & Zip-Bomb' : 'Auto-extraction with Zip-Slip & Zip-Bomb shields',
          done: true,
          desc: isFr
            ? 'Extraction sécurisée pour .zip, .rar (RAR5), .7z, .tar.gz et .iso sans risque d\'écrasement.'
            : 'Safe unarchiving for .zip, .rar (RAR5), .7z, .tar.gz, and .iso.',
        },
        {
          name: isFr ? 'Reconstitution des archives multi-parties' : 'Multi-part archive reassembly',
          done: true,
          desc: isFr
            ? 'Attente et fusion automatique de toutes les parties (.part01.rar, .z01) avant l\'extraction.'
            : 'Waits for all parts (.part01.rar, .z01) before launching extraction.',
        },
        {
          name: isFr ? 'Scan antivirus local (Windows Defender, ClamAV)' : 'Local antivirus scan (Windows Defender, ClamAV)',
          done: true,
          desc: isFr
            ? 'Analyse automatique via MpCmdRun.exe et blocage immédiat des fichiers malveillants.'
            : 'Automated scan via MpCmdRun.exe blocking malicious payloads.',
        },
        {
          name: isFr ? 'Boutons interactifs d\'extraction et d\'analyse' : 'On-demand scan & extract buttons',
          done: true,
          desc: isFr
            ? 'Scan à la demande et décompression 1-clic avec accès direct au dossier extrait.'
            : 'Direct 1-click inspection and folder access on completed items.',
        },
      ],
    },
    {
      version: 'v1.13',
      title: isFr ? 'Intégration yt-dlp, HLS Chiffré & Preview Vidéo' : 'yt-dlp Integration, Encrypted HLS & Video Preview',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Téléchargement optimisé des vidéos en ligne, déchiffrement HLS AES-128 et prévisualisation multimédia pendant le téléchargement.'
        : 'Optimized online video capture, AES-128 HLS stream decryption, and progressive media preview.',
      iconName: 'play',
      tags: ['yt-dlp', 'ffmpeg sidecar', 'HLS AES-128', 'Preview Streaming moov atom'],
      features: [
        {
          name: isFr ? 'Intégration sidecar yt-dlp avec fusion ffmpeg' : 'yt-dlp sidecar integration with ffmpeg (-c copy)',
          done: true,
          desc: isFr
            ? 'Détection des flux vidéo et assemblage direct sans réencodage (-c copy).'
            : 'Direct video and audio stream multiplexing without re-encoding.',
        },
        {
          name: isFr ? 'Déchiffrement des flux HLS chiffrés AES-128-CBC' : 'Encrypted HLS AES-128-CBC decryption',
          done: true,
          desc: isFr
            ? 'Lecture de la clé #EXT-X-KEY et déchiffrement à la volée des segments .ts (RFC 8216).'
            : 'Reads #EXT-X-KEY and decrypts .ts segments on-the-fly (RFC 8216).',
        },
        {
          name: isFr ? 'Preview multimédia pendant le téléchargement (FastStart)' : 'Progressive preview (Moov atom faststart)',
          done: true,
          desc: isFr
            ? 'Priorisation séquentielle de l\'atome moov (MP4) et serveur de streaming HTTP 206 local.'
            : 'Prioritizes MP4 moov atom and runs local HTTP 206 streaming server.',
        },
      ],
    },
    {
      version: 'v1.14',
      title: isFr ? 'Performance Adaptative (Work Stealing, AIMD) & Règles Signées' : 'Adaptive Performance (Work Stealing, AIMD) & Signed Rules',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Contrôle de congestion réseau scientifique (AIMD), vol de travail entre flux et mise à jour à chaud de règles déclaratives signées.'
        : 'Scientific network congestion control (AIMD), stream work-stealing, and hot-reloadable Ed25519 signed rules.',
      iconName: 'zap-yellow',
      tags: ['Work Stealing', 'AIMD Congestion', 'Endgame Mode', 'Règles Signées Ed25519'],
      features: [
        {
          name: isFr ? 'Algorithme Work Stealing entre segments' : 'Work-Stealing algorithm across segments',
          done: true,
          desc: isFr
            ? 'Un flux qui termine avant les autres divise dynamiquement le segment le plus lent en cours.'
            : 'Fast streams dynamically halve and take over the slowest active segment.',
        },
        {
          name: isFr ? 'Régulateur adaptatif AIMD basé sur RTT et gigue' : 'Adaptive AIMD rate regulator',
          done: true,
          desc: isFr
            ? 'Ajuste continuellement le nombre optimal de flux sans saturer la bande passante du foyer.'
            : 'Continuously tunes stream count based on RTT and packet jitter.',
        },
        {
          name: isFr ? 'Mode endgame en fin de téléchargement' : 'Endgame mode on download finish',
          done: true,
          desc: isFr
            ? 'Duplication des derniers octets restants sur tous les miroirs pour éliminer la traîne de fin.'
            : 'Duplicates remaining final bytes across all mirrors to kill tail latency.',
        },
        {
          name: isFr ? 'Règles d\'hébergeurs déclaratives signées Ed25519' : 'Ed25519 signed hoster rules',
          done: true,
          desc: isFr
            ? 'Mise à jour instantanée des sélecteurs de sites sans réinstaller l\'application.'
            : 'Hot-reloads hoster scraping selectors without app updates.',
        },
      ],
    },
    {
      version: 'v1.15',
      title: isFr ? 'Plugins WASM, Internationalisation & Candidat v2.0' : 'WASM Plugins, Internationalization & v2.0 Candidate',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Ouverture aux extensions communautaires WASM sandboxed, traduction multilingue complète et distribution officielle tout OS.'
        : 'Sandboxed WASM community resolvers, bilingual i18n FR/EN, package manager distribution, and v2.0 API.',
      iconName: 'cpu',
      tags: ['Plugins WASM Wasmtime', 'i18n FR/EN', 'winget / Scoop / Flatpak', 'Candidat v2.0'],
      features: [
        {
          name: isFr ? 'Architecture de plugins WASM sandboxed (Wasmtime)' : 'Sandboxed WASM plugin architecture (Wasmtime)',
          done: true,
          desc: isFr
            ? 'Moteur de résolveurs isolés avec mémoire bornée et permissions de requêtes validées.'
            : 'Community-authored resolvers with isolated memory and strict scopes.',
        },
        {
          name: isFr ? 'Internationalisation multilingue (Français & Anglais)' : 'Multilingual Internationalization (French & English)',
          done: true,
          desc: isFr
            ? 'Support complet i18n réactif FR/EN avec commutateur instantané et stockage persistant.'
            : 'Full reactive FR/EN language switching with persistent storage.',
        },
        {
          name: isFr ? 'Distribution sur les gestionnaires de paquets officiels' : 'Official package manager distribution',
          done: true,
          desc: isFr
            ? 'Scripts de packaging pour winget, Scoop, Homebrew Cask, Flatpak et AppImage.'
            : 'Packaging manifests for winget, Scoop, Homebrew Cask, and Flatpak.',
        },
        {
          name: isFr ? 'Finalisation et stabilisation de l\'API publique v2.0' : 'Public API v2.0 stabilization',
          done: true,
          desc: isFr
            ? 'Points d\'accès RESTful /api/v2/* versionnés, envelopes typées et spécification OpenAPI 3.0.'
            : 'Versioned REST endpoints (/api/v2/*) with OpenAPI 3.0 specification.',
        },
      ],
    },
    {
      version: 'v1.16',
      title: isFr ? 'Fiabilité Système & Résilience Réelle' : 'System Reliability & Real-World Resilience',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Survie aux aléas du système réel : mise en veille empêchée (keepawake), détection instantanée de bascule réseau (Wi-Fi/Ethernet), coupe-circuit VPN et gestion de saturation disque.'
        : 'Sleep prevention (keepawake), network change re-hook, VPN killswitch, and disk saturation protection.',
      iconName: 'shield',
      tags: ['Keepawake', 'VPN Killswitch', 'Network-watch', 'FAT32 check', 'Anti-DNS-rebinding'],
      features: [
        {
          name: isFr ? 'Empêcher la mise en veille pendant les téléchargements' : 'Prevent system sleep during active downloads',
          done: true,
          desc: isFr
            ? 'Utilisation de SetThreadExecutionState sous Windows et systemd-inhibit pour éviter toute interruption.'
            : 'SetThreadExecutionState on Windows and systemd-inhibit on Linux.',
        },
        {
          name: isFr ? 'Détection des changements de réseau et reconnexion' : 'Network change detection & instant reconnect',
          done: true,
          desc: isFr
            ? 'Fermeture des connexions fantômes et réouverture rapide en quelques secondes lors d\'un basculement.'
            : 'Purges dead sockets and reopens streams within seconds on adapter switch.',
        },
        {
          name: isFr ? 'Coupe-circuit VPN (VPN Killswitch)' : 'VPN Killswitch',
          done: true,
          desc: isFr
            ? 'Option stricte interrompant les téléchargements sensibles si le tunnel VPN est déconnecté.'
            : 'Strict option aborting sensitive downloads if the VPN tunnel drops.',
        },
        {
          name: isFr ? 'Gestion globale de saturation de l\'espace disque' : 'Disk saturation safeguards',
          done: true,
          desc: isFr
            ? 'Pause propre de l\'ensemble de la file avant erreur d\'écriture fatale.'
            : 'Cleanly pauses active queue before fatal OS disk write errors.',
        },
        {
          name: isFr ? 'Dossier temporaire SSD & transfert atomique' : 'SSD temporary buffer & atomic move',
          done: true,
          desc: isFr
            ? 'Écriture haute vitesse sur SSD local puis déplacement vérifié vers le dossier final (HDD/NAS).'
            : 'High-speed SSD staging with verified atomic move to final HDD/NAS destination.',
        },
        {
          name: isFr ? 'Protection anti-DNS rebinding' : 'Anti-DNS rebinding protection',
          done: true,
          desc: isFr
            ? 'Vérification stricte de l\'en-tête Host et rejet de toute requête externe ciblant 127.0.0.1.'
            : 'Enforces strict Host header checks rejecting external calls to 127.0.0.1.',
        },
      ],
    },
    {
      version: 'v1.17',
      title: isFr ? 'Intégrité Cryptographique & Confiance Automatique' : 'Cryptographic Integrity & Automatic Trust',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Validation automatique de l\'authenticité des fichiers sans saisie manuelle : Digest HTTP standardisé (RFC 9530/3230), signatures Minisign/Authenticode, Mark of the Web et réparation par segment.'
        : 'Automatic checksum verification: HTTP Digest RFC 9530/3230, Minisign/Authenticode signatures, Mark of the Web, and segment repair.',
      iconName: 'filecheck',
      tags: ['RFC 3230/9530', 'Minisign', 'Authenticode', 'Zone.Identifier', 'Repair-segments', 'VirusTotal'],
      features: [
        {
          name: isFr ? 'Détection automatique d\'empreintes (Digest RFC 3230/9530)' : 'Automatic digest detection (RFC 3230/9530 & S3)',
          done: true,
          desc: isFr
            ? 'Extraction transparente des sommes de contrôle depuis les en-têtes HTTP et fichiers voisins .sha256.'
            : 'Extracts checksums from HTTP headers and sibling .sha256 files.',
        },
        {
          name: isFr ? 'Vérification Minisign (Ed25519) et Authenticode' : 'Minisign (Ed25519) and Authenticode signatures',
          done: true,
          desc: isFr
            ? 'Validation cryptographique de confiance basée sur les signatures .minisig ou certificats d\'éditeurs.'
            : 'Cryptographic binary publisher verification.',
        },
        {
          name: isFr ? 'Marque d\'origine Mark of the Web (Zone.Identifier)' : 'Mark of the Web (Zone.Identifier)',
          done: true,
          desc: isFr
            ? 'Écriture du flux NTFS sous Windows pour une inspection transparente par SmartScreen/Defender.'
            : 'Writes NTFS alternate data streams for Defender/SmartScreen inspection.',
        },
        {
          name: isFr ? 'Vérification et réparation granulaire par segment' : 'Granular segment check and repair',
          done: true,
          desc: isFr
            ? 'Contrôle des blocs et retéléchargement ciblé des seuls morceaux altérés sans recommencer le fichier.'
            : 'Targeted re-downloading of only corrupted chunks without restarting the file.',
        },
        {
          name: isFr ? 'Contrôle de réputation par hachage VirusTotal opt-in' : 'Opt-in VirusTotal hash lookup',
          done: true,
          desc: isFr
            ? 'Envoi strict de l\'empreinte SHA-256 sans jamais transmettre le contenu du fichier (zero-knowledge).'
            : 'Zero-knowledge SHA-256 query without sending file contents.',
        },
      ],
    },
    {
      version: 'v1.18',
      title: isFr ? 'Capture Intelligente, Collecte & Native Messaging' : 'Smart Capture, Web Scraping & Native Messaging',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Collecte de liens par lots, Link Grabber de page web, vérificateur d\'état de disponibilité en ligne/hors-ligne et extension Native Messaging.'
        : 'Web page Link Grabber, concurrent HEAD/Range probe status checker, duplicate filter, and Native Messaging.',
      iconName: 'filter',
      tags: ['Link Grabber', 'Native Messaging', 'Probe HEAD/0-0', 'Duplicate Filter', 'Media Sniffer'],
      features: [
        {
          name: isFr ? 'Vérificateur d\'état de liens en parallèle (HEAD / Range 0-0)' : 'Parallel link status checker (HEAD / Range 0-0)',
          done: true,
          desc: isFr
            ? 'Affichage instantané du statut en ligne 🟢, hors ligne 🔴 ou protégé 🟡 avec taille et support 206.'
            : 'Instant online 🟢, offline 🔴, or protected 🟡 status with size and 206 support.',
        },
        {
          name: isFr ? 'Détection proactive des doublons' : 'Proactive duplicate detection',
          done: true,
          desc: isFr
            ? 'Identification d\'URL normalisée, de taille ou d\'empreinte déjà existante avec renommage.'
            : 'Flags duplicate URLs, hashes, and sizes with non-destructive renaming.',
        },
        {
          name: isFr ? 'Link Grabber de pages web & code HTML' : 'Web Link Grabber',
          done: true,
          desc: isFr
            ? 'Extraction par lots de tous les fichiers d\'une page avec filtres puissants par extension et regex.'
            : 'Scrapes all links from web pages with regex and extension filters.',
        },
        {
          name: isFr ? 'Intégration Native Messaging sans port ouvert' : 'Native Messaging without open ports',
          done: true,
          desc: isFr
            ? 'Communication directe avec Chrome/Firefox via stdin/stdout sans exposer de port HTTP local.'
            : 'Direct Chrome/Firefox extension communication via stdin/stdout.',
        },
        {
          name: isFr ? 'Détecteur de flux multimédia (Media Sniffer)' : 'Media Sniffer stream detector',
          done: true,
          desc: isFr
            ? 'Capture transparente des manifestes HLS/DASH et flux vidéo avec badge dynamique.'
            : 'Transparently captures HLS/DASH video manifests with dynamic badge.',
        },
      ],
    },
    {
      version: 'v1.19',
      title: isFr ? 'Moteur de Règles, Automatisation & Synchronisation Cloud' : 'Rules Engine, Watched Folder & Cloud Sync',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Automatisation complète « Si... Alors... », surveillance de dossiers locaux, flux RSS/Atom et synchronisation vers Google Drive, S3 ou SFTP via rclone.'
        : 'Automated "If... Then..." rules, local watched folder, RSS/Atom feed reader, and rclone cloud synchronization.',
      iconName: 'layers',
      tags: ['Rules Engine', 'Watched Folder', 'RSS/Atom', 'rclone', 'CLI'],
      features: [
        {
          name: isFr ? 'Moteur de règles automatisées « Si... Alors... »' : 'Automated "If... Then..." rules engine',
          done: true,
          desc: isFr
            ? 'Routage automatique vers dossiers de destination selon domaine, extension, taille ou calendrier.'
            : 'Routes downloads to target folders based on domain, extension, size, or time.',
        },
        {
          name: isFr ? 'Dossier surveillé (Watched Folder)' : 'Watched Folder',
          done: true,
          desc: isFr
            ? 'Dépôt de fichiers .torrent, .metalink, .txt ou .url pour ajout immédiat en file active.'
            : 'Monitors local directory for .torrent, .metalink, .txt, or .url drops.',
        },
        {
          name: isFr ? 'Lecteur de flux RSS/Atom automatisé avec regex' : 'RSS/Atom feed reader with regex',
          done: true,
          desc: isFr
            ? 'Surveillance et téléchargement périodique des nouvelles parutions avec déduplication SQLite.'
            : 'Auto-downloads new software releases and show episodes with deduplication.',
        },
        {
          name: isFr ? 'Envoi automatique vers le Cloud via rclone' : 'Cloud upload via rclone',
          done: true,
          desc: isFr
            ? 'Copie post-téléchargement vers Google Drive, AWS S3, Backblaze B2, pCloud ou SFTP distant.'
            : 'Post-download sync to Google Drive, S3, OneDrive, or remote SFTP.',
        },
        {
          name: isFr ? 'Interface CLI complète scriptable' : 'Full scriptable CLI',
          done: true,
          desc: isFr
            ? 'Commandes en ligne hyper-download-manager add, list, status avec sortie JSON exploitable.'
            : 'hyper-download-manager CLI with JSON output for automated scripting.',
        },
      ],
    },
    {
      version: 'v1.20',
      title: isFr ? 'Protocoles Étendus & Stockage Distant' : 'Extended Protocols & Remote Storage',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Prise en charge de tous les protocoles réseau serveur : SFTP avec clés SSH, FTP/FTPS, stockage objet S3 direct et vrai WebDAV PROPFIND.'
        : 'Comprehensive remote server support: SFTP with SSH keys, FTP/FTPS, direct S3 object storage, and WebDAV PROPFIND.',
      iconName: 'server',
      tags: ['SFTP russh', 'FTPS', 'S3 SigV4', 'WebDAV PROPFIND', 'hdm:// URL'],
      features: [
        {
          name: isFr ? 'Client SFTP natif multi-flux' : 'Multi-stream native SFTP client',
          done: true,
          desc: isFr
            ? 'Téléchargement sécurisé par clé SSH ou mot de passe avec reprise de segment.'
            : 'Encrypted transfers with SSH key or password and range resumption.',
        },
        {
          name: isFr ? 'Support FTP / FTPS avec commande REST' : 'FTP / FTPS with REST command',
          done: true,
          desc: isFr
            ? 'Prise en charge du protocole classique avec TLS explicite et mode passif PASV.'
            : 'Classic FTP with explicit TLS, passive mode (PASV), and multi-connection offsets.',
        },
        {
          name: isFr ? 'Stockage Objet S3 natif avec AWS SigV4' : 'Native S3 Object Storage with AWS SigV4',
          done: true,
          desc: isFr
            ? 'URLs pré-signées et protocole s3:// avec trousseau d\'identifiants AWS/MinIO/Wasabi.'
            : 'Presigned URLs and s3:// scheme with AWS/MinIO/Wasabi credentials.',
        },
        {
          name: isFr ? 'Vrai client WebDAV avec commande PROPFIND' : 'WebDAV client with PROPFIND',
          done: true,
          desc: isFr
            ? 'Parcours des arborescences de dossiers distants et sélection fine de fichiers.'
            : 'Remote directory tree inspection and chunked streaming.',
        },
        {
          name: isFr ? 'Schéma d\'URL hdm:// pour déclenchement web' : 'System hdm:// URL scheme',
          done: true,
          desc: isFr
            ? 'Ajout de téléchargements depuis un lien cliquable dans n\'importe quel navigateur.'
            : 'System-wide 1-click download trigger from any web browser.',
        },
      ],
    },
    {
      version: 'v1.21',
      title: isFr ? 'Réseau Avancé & Multi-Homing Concurrent' : 'Advanced Networking & Concurrent Multi-Homing',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Agrégation multi-interfaces (Wi-Fi + Ethernet), contrôle de congestion poli style LEDBAT (RFC 6817), DNS sécurisé (DoH) et Happy Eyeballs (RFC 8305).'
        : 'Multi-interface NIC bonding (Wi-Fi + Ethernet), LEDBAT congestion mode (RFC 6817), encrypted DoH, and Happy Eyeballs.',
      iconName: 'wifi',
      tags: ['Multi-interfaces', 'LEDBAT background', 'DoH Cloudflare/Google', 'Happy Eyeballs RFC 8305', 'PAC Proxy'],
      features: [
        {
          name: isFr ? 'Multi-interfaces concurrentes (Wi-Fi + Ethernet)' : 'Concurrent multi-interfaces (Wi-Fi + Ethernet)',
          done: true,
          desc: isFr
            ? 'Distribution équilibrée des flux sur plusieurs cartes réseau simultanées pour contourner les plafonds.'
            : 'Distributes streams across physical NICs to bypass per-adapter limits.',
        },
        {
          name: isFr ? 'Mode arrière-plan poli style LEDBAT (RFC 6817)' : 'LEDBAT polite background mode (RFC 6817)',
          done: true,
          desc: isFr
            ? 'Surveillance de la latence de transit aller-retour (RTT) et réduction dynamique automatique.'
            : 'Measures queuing delay and yields throughput to gaming and video calls.',
        },
        {
          name: isFr ? 'Résolution DNS chiffrée (DNS-over-HTTPS)' : 'Encrypted DNS (DNS-over-HTTPS)',
          done: true,
          desc: isFr
            ? 'Résolveurs DoH Cloudflare & Google avec Happy Eyeballs RFC 8305 pour bascule IPv4/IPv6 rapide.'
            : 'Cloudflare & Google DoH with Happy Eyeballs RFC 8305 IPv4/IPv6 race.',
        },
        {
          name: isFr ? 'Règles de routage proxy et fichiers PAC' : 'Proxy routing rules & PAC files',
          done: true,
          desc: isFr
            ? 'Attribution de proxy dédiée par domaine, masque CIDR ou script d\'autoconfiguration PAC.'
            : 'Custom proxy routing by domain, CIDR mask, or PAC script.',
        },
      ],
    },
    {
      version: 'v1.22',
      title: isFr ? 'Moteur BitTorrent Pair-à-Pair Complet' : 'Full BitTorrent Peer-to-Peer Engine',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Protocole BitTorrent natif complet : BEP 15 UDP Trackers, BEP 3 HTTP, Peer Wire handshakes, DHT Kademlia BEP 5, PEX BEP 11, mode séquentiel streaming et politiques de ratio.'
        : 'Complete native BitTorrent: UDP/HTTP Trackers (BEP 15 & 3), DHT Kademlia BEP 5, PEX BEP 11, sequential streaming, and seeding ratio.',
      iconName: 'globe',
      tags: ['BEP 15/3/10', 'DHT Kademlia', 'PEX BEP 11', 'Sequential Stream', 'Seeding Ratio'],
      features: [
        {
          name: isFr ? 'Moteur P2P & Trackers UDP/HTTP (BEP 15 & 3)' : 'P2P Engine & Trackers (BEP 15 & 3)',
          done: true,
          desc: isFr
            ? 'Connect, announce, scrape et extraction compacte des pairs IPv4/Port.'
            : 'Connect, announce, scrape, and compact IPv4/Port peer parsing.',
        },
        {
          name: isFr ? 'DHT Kademlia & Peer Exchange (PEX)' : 'DHT Kademlia & Peer Exchange (PEX)',
          done: true,
          desc: isFr
            ? 'Réseau décentralisé sans tracker et diffusion continue des pairs.'
            : 'Trackerless decentralized peer discovery.',
        },
        {
          name: isFr ? 'Mode séquentiel pour aperçu vidéo immédiat' : 'Sequential mode for live video preview',
          done: true,
          desc: isFr
            ? 'Téléchargement linéaire des pièces (0, 1, 2...) pour streaming direct.'
            : 'Linear piece downloading (0, 1, 2...) for immediate media playback.',
        },
        {
          name: isFr ? 'Règles de partage et de ratio configurables' : 'Configurable seeding and ratio policies',
          done: true,
          desc: isFr
            ? 'Plafonds d\'émission, ratio cible et arrêt automatique après durée de seed.'
            : 'Upload limits, target ratio, and auto-stop on completion.',
        },
      ],
    },
    {
      version: 'v1.23',
      title: isFr ? 'Expérience Utilisateur Moderne & Intégration Système' : 'Modern UX & System Desktop Integration',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Palette de commandes clavier Ctrl+K, liste virtualisée pour 10 000+ éléments, mini-widget flottant et jauge dans la barre des tâches.'
        : 'Ctrl+K command palette, virtualized list for 10,000+ items, mini-HUD widget, and Windows taskbar progress.',
      iconName: 'terminal',
      tags: ['Ctrl+K cmdk', 'Virtual list 10k+', 'HUD Mini-widget', 'Taskbar progress', 'Wizard'],
      features: [
        {
          name: isFr ? 'Palette de commandes rapide (Ctrl+K)' : 'Fast Command Palette (Ctrl+K)',
          done: true,
          desc: isFr
            ? 'Accès instantané au clavier à toutes les actions, filtres et paramètres.'
            : 'Instant keyboard access to all actions, filters, and settings.',
        },
        {
          name: isFr ? 'Liste virtualisée haute performance' : 'High-performance virtualized list',
          done: true,
          desc: isFr
            ? 'Fluidité totale garantie même avec plus de 10 000 téléchargements dans la liste.'
            : 'Smooth 60 FPS scrolling even with 10,000+ downloads.',
        },
        {
          name: isFr ? 'Mini-widget flottant transparent (HUD Débit)' : 'Floating Mini-Widget (Throughput HUD)',
          done: true,
          desc: isFr
            ? 'Fenêtre compacte discrète toujours visible affichant le débit en direct.'
            : 'Compact transparent overlay showing live network throughput.',
        },
        {
          name: isFr ? 'Jauge de progression dans la barre des tâches Windows' : 'Windows taskbar progress indicator',
          done: true,
          desc: isFr
            ? 'Indicateur visuel vert/jaune d\'avancement direct sur l\'icône de la barre des tâches.'
            : 'Green/amber progress bar rendered directly on the taskbar icon.',
        },
      ],
    },
    {
      version: 'v1.24',
      title: isFr ? 'Écosystème Mobile, Multi-Machines & Sécurité' : 'Mobile Ecosystem, Multi-Device & Security',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'WebUI Progressive Web App (PWA), appairage instantané par QR Code, double authentification TOTP RFC 6238 et jetons d\'API scopés.'
        : 'Progressive Web App (PWA), instant QR Code pairing, RFC 6238 TOTP 2FA, and scoped API tokens.',
      iconName: 'smartphone',
      tags: ['PWA Mobile', 'QR Code Pair', 'TOTP 2FA', 'Scoped Tokens', 'Audit Log'],
      features: [
        {
          name: isFr ? 'Application PWA installable sur mobile & tablette' : 'Installable PWA for mobile & tablet',
          done: true,
          desc: isFr
            ? 'Interface tactile ergonomique avec Service Worker de cache hors-ligne.'
            : 'Touch-optimized standalone UI with offline Service Worker caching.',
        },
        {
          name: isFr ? 'Appairage instantané par QR Code sécurisé' : 'Instant secure QR Code pairing',
          done: true,
          desc: isFr
            ? 'Connexion mobile en un scan sans saisie de token ou d\'adresse IP.'
            : 'Connects phones with one camera scan without typing tokens or IP addresses.',
        },
        {
          name: isFr ? 'Double authentification TOTP (RFC 6238)' : 'TOTP Two-Factor Authentication (RFC 6238)',
          done: true,
          desc: isFr
            ? 'Module cryptographique HMAC-SHA1 et Base32 natif en Rust avec codes de secours.'
            : 'Native Rust HMAC-SHA1 and Base32 engine with single-use recovery codes.',
        },
        {
          name: isFr ? 'Jetons d\'API avec restrictions de portée (scopes)' : 'Scoped API access tokens',
          done: true,
          desc: isFr
            ? 'Création de clés API spécifiques en lecture seule, ajout ou admin avec journal d\'audit.'
            : 'Granular read, add, or admin API tokens with SQLite audit trail.',
        },
      ],
    },
    {
      version: 'v1.25',
      title: isFr ? 'Observabilité, Diagnostic & Tableau de Santé' : 'Observability, Diagnostics & Health Dashboard',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Surveillance proactive de l\'écosystème : tableau de santé des hébergeurs 🟢🟡🔴, métriques Prometheus /metrics et paquets de diagnostic sans secrets.'
        : 'Proactive cloud hoster health probes 🟢🟡🔴, OpenMetrics Prometheus /metrics, and sanitized zero-leak diagnostics.',
      iconName: 'activity',
      tags: ['Resolver Health', 'Prometheus /metrics', 'HAR trace', 'Sanitized diag'],
      features: [
        {
          name: isFr ? 'Tableau de santé des hébergeurs en direct (🟢🟡🔴)' : 'Live hosters health dashboard (🟢🟡🔴)',
          done: true,
          desc: isFr
            ? 'Indicateur de statut, latence (ms) et taux de succès sur 7 jours pour chaque hébergeur.'
            : 'Latency (ms), status, and 7-day uptime tracking across 9 major hosters.',
        },
        {
          name: isFr ? 'Génération de paquets de diagnostic expurgés (Zero-Leak)' : 'Sanitized diagnostic package (Zero-Leak)',
          done: true,
          desc: isFr
            ? 'Rapports d\'erreurs techniques anonymisés masquant automatiquement clés API et cookies privés.'
            : 'Auto-redacted support archives scrubbing API keys, tokens, and cookies.',
        },
        {
          name: isFr ? 'Point de métriques Prometheus (/metrics)' : 'Prometheus metrics endpoint (/metrics)',
          done: true,
          desc: isFr
            ? 'Format standard OpenMetrics pour Grafana et supervision NAS.'
            : 'Standard OpenMetrics format for Grafana and NAS monitoring.',
        },
        {
          name: isFr ? 'Traces réseau HTTP Archive (HAR 1.2)' : 'HTTP Archive traces (HAR 1.2)',
          done: true,
          desc: isFr
            ? 'Export de traces réseau complètes compatibles Chrome DevTools et Wireshark.'
            : 'Full HTTP exchange traces inspectable in Chrome DevTools and Wireshark.',
        },
      ],
    },
    {
      version: 'v1.26',
      title: isFr ? 'Chaîne d\'Approvisionnement & Confiance Logicielle' : 'Software Supply Chain & Software Trust',
      targetDate: isFr ? 'Octobre 2026' : 'October 2026',
      status: 'completed',
      description: isFr
        ? 'Sécurité de la chaîne de compilation : audit continu des dépendances (cargo-deny), SBOM CycloneDX 1.5, attestations SLSA v1.0/Cosign et signature binaire Authenticode/macOS.'
        : 'Continuous dependency audit (cargo-deny), CycloneDX 1.5 SBOM, SLSA v1.0/Cosign attestations, and Authenticode signatures.',
      iconName: 'package',
      tags: ['cargo-deny', 'SBOM CycloneDX', 'SLSA v1.0', 'Authenticode', 'Notarisation'],
      features: [
        {
          name: isFr ? 'Audit automatisé des vulnérabilités (cargo-deny)' : 'Automated dependency vulnerability audit (cargo-deny)',
          done: true,
          desc: isFr
            ? 'Contrôle continu des failles de sécurité (0 CVE) et conformité stricte des licences permissives.'
            : 'Zero CVE policy and strict permissive license enforcement.',
        },
        {
          name: isFr ? 'Génération de SBOM normalisé (CycloneDX 1.5)' : 'Standardized SBOM generation (CycloneDX 1.5)',
          done: true,
          desc: isFr
            ? 'Inventaire cryptographique complet des 23 composants Rust et React avec Package URLs (PURL).'
            : 'Cryptographic inventory of all 23 components with PURLs and SHA-256.',
        },
        {
          name: isFr ? 'Attestation de provenance cryptographique (SLSA v1.0)' : 'Cryptographic provenance attestation (SLSA v1.0)',
          done: true,
          desc: isFr
            ? 'Déclaration in-toto certifiée liant le binaire à l\'environnement de build reproductible.'
            : 'in-toto declaration linking binary to reproducible build environment.',
        },
        {
          name: isFr ? 'Signature numérique Authenticode & notarisation Apple' : 'Digital Authenticode signature & Apple notarization',
          done: true,
          desc: isFr
            ? 'Validation de chaîne de certificats officielle et horodatage RFC 3161.'
            : 'Valid X.509 code signing certificates and RFC 3161 timestamps.',
        },
      ],
    },
    {
      version: 'v2.0',
      title: isFr ? 'Stabilisation Finale & Publication Majeure' : 'Final Stabilization & Major Release',
      targetDate: isFr ? 'Fin 2026 / 2027' : 'Late 2026 / 2027',
      status: 'planned',
      description: isFr
        ? 'Aboutissement complet du projet Hyper Download Manager : API publique figée, guides de migration, benchmarks certifiés et suite de tests à 100 % au vert.'
        : 'Culmination of Hyper Download Manager: frozen public API, migration wizards, certified benchmarks, and 100% green tests.',
      iconName: 'sparkles',
      tags: ['Stable Release', 'Zero Blocker', 'Migration Guides', 'Certified Benchmarks'],
      features: [
        {
          name: isFr ? 'Gel officiel de l\'API publique v2.0' : 'Official freeze of Public API v2.0',
          done: false,
          desc: isFr
            ? 'Garantie de compatibilité ascendante stricte pour l\'ensemble des scripts et intégrations externes.'
            : 'Strict backwards compatibility guarantee for scripts and integrations.',
        },
        {
          name: isFr ? 'Guides de migration assistés depuis JDownloader et IDM' : 'Assisted migration from JDownloader and IDM',
          done: false,
          desc: isFr
            ? 'Import facile de l\'historique, des paramètres de connexion et des listes de liens.'
            : 'Easy import of history, credentials, and URL queues.',
        },
        {
          name: isFr ? 'Publication des rapports de benchmarks certifiés' : 'Certified benchmark reports publication',
          done: false,
          desc: isFr
            ? 'Comparaisons documentées sur réseaux réels et latences simulées démontrant la supériorité du moteur Rust.'
            : 'Real-world network performance reports proving Rust engine throughput.',
        },
      ],
    },
  ];

  if (isAr) {
    return milestones.map((m) => {
      const arData = AR_MILESTONE_DATA[m.version];
      if (!arData) return m;
      return {
        ...m,
        title: arData.title,
        targetDate: arData.targetDate,
        description: arData.desc,
      };
    });
  }

  return milestones;
}
