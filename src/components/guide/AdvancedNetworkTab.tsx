import React from 'react';
import {
  Wifi,
  Activity,
  Zap,
  Globe,
  Gauge,
  CheckCircle2,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export const AdvancedNetworkTab: React.FC = () => {
  const { language } = useI18n();
  const isFr = language === 'fr';

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Wifi className="w-5 h-5 text-indigo-400" />
            <span>
              {isFr
                ? 'Réseau Avancé : AIMD, Mode LEDBAT & Multi-Homing Concurrent'
                : 'Advanced Networking: AIMD, LEDBAT Mode & Concurrent Multi-Homing'}
            </span>
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-mono text-xs">
            RFC 6817 • RFC 8305 • AIMD • Work Stealing
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Hyper Download Manager ne se contente pas d\'ouvrir des connexions brutes : il intègre un régulateur de congestion scientifique (AIMD), un mode arrière-plan poli non-intrusif (LEDBAT RFC 6817), l\'agrégation physique multi-cartes (Wi-Fi + Ethernet) et la résolution Happy Eyeballs RFC 8305 pour maximiser le débit sans saturer votre connexion domestique.'
            : 'Hyper Download Manager features scientific congestion control (AIMD), an ultra-polite background transfer mode (LEDBAT RFC 6817), dual NIC multi-homing (Wi-Fi + Ethernet), and Happy Eyeballs RFC 8305 fast DNS resolution to maximize throughput without bottlenecking household traffic.'}
        </p>

        {/* 4 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-indigo-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-300 font-bold text-xs">
              <Activity className="w-4 h-4 text-indigo-400" />
              <span>{isFr ? 'Régulateur AIMD' : 'AIMD Regulator'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Hausse additive (+α) en condition saine et réduction multiplicative (×0.5) dès détection d\'instabilité RTT.'
                : 'Additive increase (+α) under healthy conditions and multiplicative decrease (×0.5) on RTT spike detection.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
              <Gauge className="w-4 h-4 text-purple-400" />
              <span>{isFr ? 'LEDBAT RFC 6817' : 'LEDBAT RFC 6817'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Mesure du délai de mise en file (bufferbloat). Cède la priorité instantanément aux jeux vidéo et appels Zoom.'
                : 'Monitors queuing delay (bufferbloat). Automatically yields throughput to video calls and gaming.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>{isFr ? 'Multi-Homing NIC' : 'Multi-Homing NIC'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Sockets liées physiquement à des adaptateurs différents (Wi-Fi + Ethernet) pour doubler le débit réel.'
                : 'Sockets bound to distinct physical adapters (Wi-Fi + Ethernet) to bypass single-adapter rate caps.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
              <Globe className="w-4 h-4 text-emerald-400" />
              <span>{isFr ? 'Happy Eyeballs' : 'Happy Eyeballs'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Résolution concurrente IPv4/IPv6 (RFC 8305) et DNS-over-HTTPS (DoH Cloudflare & Google).'
                : 'Concurrent IPv4/IPv6 resolution (RFC 8305) and encrypted DNS-over-HTTPS (Cloudflare & Google DoH).'}
            </p>
          </div>
        </div>
      </div>

      {/* Section 1: Algorithme AIMD & Work-Stealing */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Zap className="w-4 h-4 text-yellow-400" />
          <span>
            {isFr
              ? 'Contrôle de Congestion AIMD & Algorithme Work-Stealing'
              : 'AIMD Congestion Control & Work-Stealing Algorithm'}
          </span>
        </h3>
        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Contrairement aux gestionnaires de téléchargement naïfs qui ouvrent aveuglément 32 flux et saturent le buffer du routeur (Bufferbloat), HDM échantillonne la gigue et le RTT (Round-Trip Time) toutes les 250 ms.'
            : 'Unlike naive download managers that blindly open 32 connections and flood the router buffer, HDM samples packet jitter and RTT every 250ms.'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-emerald-400 font-bold uppercase tracking-wider text-[11px]">
              {isFr ? '1. Augmentation Additive (+α)' : '1. Additive Increase (+α)'}
            </span>
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
              W(t + 1) = W(t) + α &nbsp;&nbsp;(quand RTT &lt; RTT_base + 30ms)
            </div>
            <p className="text-[11px] text-slate-400 font-sans leading-relaxed">
              {isFr
                ? 'Si la latence reste stable, le moteur augmente progressivement la taille des fenêtres et alloue de nouveaux flux jusqu\'au plafond optimal détecté.'
                : 'When network latency remains clean and stable, the engine incrementally expands buffer windows and streams up to the safe maximum.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <span className="text-rose-400 font-bold uppercase tracking-wider text-[11px]">
              {isFr ? '2. Diminution Multiplicative (×β)' : '2. Multiplicative Decrease (×β)'}
            </span>
            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-slate-300 text-[11px]">
              W(t + 1) = W(t) × (1 - β) &nbsp;&nbsp;(quand RTT &gt; RTT_seuil ou perte)
            </div>
            <p className="text-[11px] text-slate-400 font-sans leading-relaxed">
              {isFr
                ? 'Dès qu\'une hausse soudaine de latence ou un paquet manquant est détecté, le moteur divise immédiatement la pression réseau par deux pour laisser respirer la ligne.'
                : 'As soon as latency spikes or a packet drops, the engine cuts throughput pressure by half to clear queue buildup.'}
            </p>
          </div>
        </div>

        {/* Work Stealing Explanation */}
        <div className="p-4 rounded-xl bg-purple-950/20 border border-purple-500/30 space-y-2">
          <span className="text-purple-300 font-bold text-xs flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-purple-400" />
            <span>{isFr ? 'Élimination de la « traîne de fin » par Work-Stealing' : 'Endgame "Tail-Latency" Elimination via Work-Stealing'}</span>
          </span>
          <p className="text-xs text-slate-300 leading-relaxed">
            {isFr
              ? 'Dans les gestionnaires traditionnels, le dernier segment restant bloque souvent à 99% car il est affecté à un worker lent. Dans HDM, un worker Tokio qui termine son segment « vole » instantanément la moitié restante du segment le plus lent en cours, découpant l\'intervalle restant en deux requêtes parallèles équilibrées.'
              : 'Traditional managers often stall at 99% because one stream gets throttled. In HDM, Tokio workers that complete early dynamically steal and halve the slowest active byte range, guaranteeing zero finish latency.'}
          </p>
        </div>
      </div>

      {/* Section 2: Mode Arrière-plan LEDBAT (RFC 6817) */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Gauge className="w-4 h-4 text-cyan-400" />
          <span>
            {isFr
              ? 'Mode Arrière-plan Poli LEDBAT (Low Extra Delay Background Transport - RFC 6817)'
              : 'LEDBAT Polite Background Mode (RFC 6817)'}
          </span>
        </h3>
        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'LEDBAT est le standard IETF conçu pour faire cohabiter des téléchargements massifs de plusieurs dizaines de gigaoctets avec des usages ultra-sensibles à la latence (jeux compétitifs, visioconférences, appels vocaux).'
            : 'LEDBAT is the IETF standard designed to allow heavy gigabyte downloads to coexist seamlessly with latency-sensitive traffic such as competitive gaming, video conferencing, and VoIP.'}
        </p>

        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-mono">
            <span className="text-slate-300 font-bold">
              {isFr ? 'Calcul continu du délai de mise en file :' : 'Continuous Queuing Delay Calculation:'}
            </span>
            <span className="text-cyan-400 bg-cyan-950/80 px-2.5 py-0.5 rounded border border-cyan-500/30">
              QueueDelay = Current_RTT - Base_RTT (Cible : 100 ms)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-slate-950/80 border border-emerald-500/30 space-y-1">
              <span className="text-emerald-400 font-bold text-[11px] flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>QueueDelay &lt; 80 ms</span>
              </span>
              <p className="text-[11px] text-slate-400">
                {isFr
                  ? 'Ligne libre. Le débit monte à 100% de la capacité maximale sans aucune restriction.'
                  : 'Clean line. Throughput accelerates to 100% of maximum bandwidth.'}
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-950/80 border border-amber-500/30 space-y-1">
              <span className="text-amber-400 font-bold text-[11px] flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>QueueDelay ~ 100 ms</span>
              </span>
              <p className="text-[11px] text-slate-400">
                {isFr
                  ? 'Équilibre parfait. Le débit est stabilisé exactement au niveau qui ne crée aucun ping pour les autres machines.'
                  : 'Perfect balance. Throughput stabilizes at the exact rate that introduces 0ms extra lag.'}
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-950/80 border border-rose-500/30 space-y-1">
              <span className="text-rose-400 font-bold text-[11px] flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                <span>QueueDelay &gt; 120 ms</span>
              </span>
              <p className="text-[11px] text-slate-400">
                {isFr
                  ? 'Un jeu ou appel a démarré. HDM réduit immédiatement son débit de 80% pour préserver le ping à 15 ms.'
                  : 'Heavy traffic detected. HDM yields 80% of its rate to keep ping down to 15ms.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Multi-Homing & Happy Eyeballs */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Globe className="w-4 h-4 text-emerald-400" />
          <span>
            {isFr
              ? 'Multi-Homing Concurrent (Wi-Fi + Ethernet) & Happy Eyeballs RFC 8305'
              : 'Concurrent Multi-Homing (Wi-Fi + Ethernet) & Happy Eyeballs RFC 8305'}
          </span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <span className="text-cyan-300 font-bold flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>{isFr ? 'Multi-Homing par liaison de socket (NIC Binding)' : 'Multi-Homing by Socket Binding (NIC Binding)'}</span>
            </span>
            <p className="text-slate-300 leading-relaxed">
              {isFr
                ? 'Lorsque plusieurs interfaces réseau sont actives (par exemple Wi-Fi 6 + Ethernet Gigabit ou partage 5G), HDM peut lier explicitement les sockets TCP aux cartes réseau avec IP_UNICAST_IF (Windows) ou SO_BINDTODEVICE (Linux). Les segments pairs transitent par l\'Ethernet et les segments impairs par le Wi-Fi, cumulant leurs débits respectifs.'
                : 'When multiple network cards are active (e.g. Wi-Fi 6 + Gigabit Ethernet or 5G tethering), HDM explicitly binds TCP sockets via IP_UNICAST_IF (Windows) or SO_BINDTODEVICE (Linux). Segments are partitioned across interfaces, aggregating both pipes seamlessly.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <span className="text-emerald-300 font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>{isFr ? 'Happy Eyeballs v2 (RFC 8305) & DoH' : 'Happy Eyeballs v2 (RFC 8305) & DoH'}</span>
            </span>
            <p className="text-slate-300 leading-relaxed">
              {isFr
                ? 'HDM résout en parallèle les enregistrements IPv6 (AAAA) et IPv4 (A). IPv6 bénéficie d\'une priorité de 50 ms ; si la route IPv6 est défaillante ou lente, le moteur bascule instantanément sur IPv4 sans aucun délai visible. La résolution DNS chiffrée (DNS-over-HTTPS via Cloudflare 1.1.1.1 ou Google 8.8.8.8) protège contre la censure et le détournement DNS des FAI.'
                : 'HDM queries IPv6 (AAAA) and IPv4 (A) records concurrently with a 50ms IPv6 head start. If IPv6 is broken or slow, it instantly falls back to IPv4 with zero perceptible delay. Encrypted DNS-over-HTTPS (Cloudflare & Google DoH) protects against ISP tampering and censorship.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
