"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { REGIAO, type Placa } from "@/lib/placas";

export type Ponto = { latitude: number; longitude: number };
/** Para onde o mapa vai: um ponto ou vários (todos cabem na tela). Objeto novo = novo movimento. */
export type Foco = { pontos: Ponto[] };

type Pronto = { L: typeof Leaflet; mapa: Leaflet.Map };

/** Com número (alunos que vieram pela placa), ele vai dentro do pino; sem vínculo, fica só o ponto branco. */
function icone(L: typeof Leaflet, cor: string, grande: boolean, numero: number | null = null) {
  const l = grande ? 44 : 36;
  const miolo =
    numero === null
      ? '<circle cx="15" cy="14.5" r="5" fill="#fff"/>'
      : `<circle cx="15" cy="14.5" r="10" fill="#fff"/><text x="15" y="18.7" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="${numero > 99 ? 9 : 12}" fill="${cor}">${numero}</text>`;
  const a = Math.round(l * 1.3);
  return L.divIcon({
    className: "",
    iconSize: [l, a],
    iconAnchor: [l / 2, a],
    html: `<svg viewBox="0 0 30 39" width="${l}" height="${a}" style="display:block;filter:drop-shadow(0 1px 2px rgb(0 0 0/.35))"><path d="M15 1C7.3 1 1 7.2 1 14.8 1 25 15 38 15 38s14-13 14-23.2C29 7.2 22.7 1 15 1z" fill="${cor}" stroke="#fff" stroke-width="1.5"/>${miolo}</svg>`,
  });
}

/** Mapa do OpenStreetMap (gratuito, sem chave). Os créditos no canto são obrigatórios. */
export function Mapa(props: {
  placas: Placa[];
  /** Alunos por opção de Como conheceu. */
  alunos: Map<string, number>;
  selecionada: string | null;
  rascunho: Ponto | null;
  foco: Foco | null;
  marcando: boolean;
  aoTocar: (p: Ponto) => void;
  aoEscolher: (id: string) => void;
}) {
  const { placas, alunos, selecionada, rascunho, foco, marcando } = props;
  const caixa = useRef<HTMLDivElement>(null);
  const [pronto, setPronto] = useState<Pronto | null>(null);
  const [falhou, setFalhou] = useState(false);
  const tocar = useEffectEvent((p: Ponto) => props.aoTocar(p));
  const escolher = useEffectEvent((id: string) => props.aoEscolher(id));
  const pontosIniciais = useEffectEvent(() => placas);

  useEffect(() => {
    let mapa: Leaflet.Map | null = null;
    let tamanho: ResizeObserver | null = null;
    let saiu = false;
    // O Leaflet só funciona no navegador: carrega aqui, não no servidor.
    import("leaflet")
      .then((m) => {
        if (saiu || !caixa.current) return;
        const L = m.default ?? m;
        const novo = L.map(caixa.current, { zoomControl: false, maxZoom: 19 });
        mapa = novo;
        L.control.zoom({ position: "bottomright", zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(novo);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
        }).addTo(novo);
        const pontos = pontosIniciais().map((p): [number, number] => [p.latitude, p.longitude]);
        if (pontos.length) novo.fitBounds(pontos, { padding: [50, 50], maxZoom: 14 });
        else novo.fitBounds(REGIAO);
        novo.on("click", (e) => {
          const p = e.latlng.wrap();
          tocar({ latitude: p.lat, longitude: p.lng });
        });
        tamanho = new ResizeObserver(() => novo.invalidateSize());
        tamanho.observe(caixa.current);
        setPronto({ L, mapa: novo });
      })
      .catch(() => !saiu && setFalhou(true));
    return () => {
      saiu = true;
      tamanho?.disconnect();
      mapa?.remove();
      setPronto(null);
    };
  }, []);

  useEffect(() => {
    if (!pronto) return;
    const { L, mapa } = pronto;
    const camada = L.layerGroup().addTo(mapa);
    for (const p of placas) {
      const ativa = p.id === selecionada;
      const n = p.origem_id ? (alunos.get(p.origem_id) ?? 0) : null;
      L.marker([p.latitude, p.longitude], {
        icon: icone(L, ativa ? "#001780" : "#0073b4", ativa, n),
        title: n === null ? p.nome : `${p.nome}: ${n} ${n === 1 ? "aluno" : "alunos"}`,
        alt: `Placa: ${p.nome}`,
        opacity: marcando ? 0.55 : 1,
        zIndexOffset: ativa ? 1000 : 0,
      })
        .on("click", () => escolher(p.id))
        .addTo(camada);
    }
    return () => {
      camada.remove();
    };
  }, [pronto, placas, alunos, selecionada, marcando]);

  useEffect(() => {
    if (!pronto || !rascunho) return;
    const { L, mapa } = pronto;
    const pino = L.marker([rascunho.latitude, rascunho.longitude], { icon: icone(L, "#b42828", true), draggable: true, autoPan: true, zIndexOffset: 2000, title: "Arraste para ajustar" })
      .on("dragend", () => {
        const p = pino.getLatLng();
        tocar({ latitude: p.lat, longitude: p.lng });
      })
      .addTo(mapa);
    return () => {
      pino.remove();
    };
  }, [pronto, rascunho]);

  useEffect(() => {
    if (!pronto || !foco?.pontos.length) return;
    const { mapa } = pronto;
    const [unico] = foco.pontos;
    if (foco.pontos.length === 1) mapa.setView([unico.latitude, unico.longitude], Math.max(mapa.getZoom(), 16));
    else mapa.fitBounds(foco.pontos.map((p): [number, number] => [p.latitude, p.longitude]), { padding: [50, 50], maxZoom: 16 });
  }, [pronto, foco]);

  return (
    <>
      {/* O Leaflet põe as classes dele neste elemento: className fixo, senão o React as apaga ao mudar. */}
      <div className={`h-full w-full ${marcando ? "[&_.leaflet-grab]:cursor-crosshair" : ""}`}>
        <div ref={caixa} role="region" aria-label="Mapa das placas" className="h-full w-full" />
      </div>
      {falhou && <p className="absolute inset-0 flex items-center justify-center bg-white p-5 text-perigo">O mapa não abriu. Confira a internet e recarregue a página.</p>}
    </>
  );
}
