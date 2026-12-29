import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { CARDS_FOR_PATCH, EVENTS, MAX_FOCI, MAX_HAND, MAX_OUTBREAKS, MAX_SOCS, NODE, RATES, ROLES, THREAT_INFO, THREATS } from '../game/data';
import { pickQuiz, SCENARIOS, THREAT_SHEETS } from '../game/education';
import { activePlayer, cardsNeeded, cityCards, eventOwner, rate, shuffle, socNodes } from '../game/engine';
import type { Action, EventId, GameState, NodeId, Threat } from '../game/types';
import { btnGhost, btnPrimary, Dialog } from './Dialog';
import { ThreatIcon } from './ThreatShape';

interface Base {
  game: GameState;
  onAct: (a: Action) => void;
  onClose: () => void;
}

const rowBtn = 'w-full flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400 px-3 py-2.5 text-left text-sm';

export const PatchDialog: React.FC<Base & { threat: Threat }> = ({ game, threat, onAct, onClose }) => {
  const me = activePlayer(game);
  const need = cardsNeeded(me);
  const mine = cityCards(me, threat);
  const [cards, setCards] = useState<NodeId[]>(mine.slice(0, need));
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const quiz = useMemo(() => pickQuiz(threat, game.stats.quizAsked), [threat]);
  const options = useMemo(() => shuffle(quiz.options), [quiz]);
  const right = answer === quiz.options[0];
  const toggle = (id: NodeId) => setCards((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < need ? [...c, id] : c));

  // Una vez vista la pregunta ya no se puede salir, para que no se consulte gratis
  if (asking) {
    return (
      <Dialog
        title={`Pregunta sobre ${THREAT_INFO[threat].name}`}
        subtitle="Si aciertas, el parche no gasta acción."
        footer={
          <button type="button" className={btnPrimary} disabled={!answer} onClick={() => onAct({ type: 'patch', threat, cards, quiz: { id: quiz.id, right } })}>
            Desarrollar parche
          </button>
        }
      >
        <p className="font-semibold">{quiz.question}</p>
        <div className="space-y-2">
          {options.map((o) => {
            const tone = !answer ? 'border-slate-700 bg-slate-900 hover:border-cyan-400' : o === quiz.options[0] ? 'border-emerald-400 bg-emerald-950/60' : o === answer ? 'border-rose-400 bg-rose-950/50' : 'border-slate-800 bg-slate-900 text-slate-400';
            return (
              <button key={o} type="button" data-testid="answer" disabled={!!answer} onClick={() => setAnswer(o)} className={`w-full rounded-lg border px-3 py-2.5 text-left text-sm ${tone}`}>
                {o}
              </button>
            );
          })}
        </div>
        {answer && (
          <p role="status" className="text-sm text-slate-200">
            <strong className={right ? 'text-emerald-300' : 'text-amber-300'}>{right ? 'Correcto.' : 'No es esa.'}</strong> {quiz.why}
          </p>
        )}
      </Dialog>
    );
  }
  return (
    <Dialog
      title={`Parche contra ${THREAT_INFO[threat].name}`}
      subtitle={`Se gastan ${need} cartas de ${THREAT_INFO[threat].region}.`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnGhost} disabled={cards.length !== need} onClick={() => onAct({ type: 'patch', threat, cards })}>
            Sin pregunta (1 acción)
          </button>
          <button type="button" className={btnPrimary} disabled={cards.length !== need} onClick={() => setAsking(true)}>
            Responder una pregunta
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-300">Si aciertas la pregunta, el parche no gasta acción. Si fallas, se desarrolla igual y gastas una.</p>
      <div className="grid grid-cols-2 gap-2">
        {mine.map((id) => (
          <label key={id} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm cursor-pointer">
            <input type="checkbox" checked={cards.includes(id)} disabled={!cards.includes(id) && cards.length === need} onChange={() => toggle(id)} className="w-4 h-4 accent-cyan-400" />
            {NODE[id].name}
          </label>
        ))}
      </div>
    </Dialog>
  );
};

export const ZeroDayDialog: React.FC<{ game: GameState; onAct: (a: Action) => void; onBlocklist: () => void }> = ({ game, onAct, onBlocklist }) => {
  const z = game.zeroday!;
  const node = z.node ? NODE[z.node] : null;
  const tip = node ? THREAT_SHEETS[node.threat].defend[game.stats.zerodays % THREAT_SHEETS[node.threat].defend.length] : null;
  return (
    <Dialog
      title="Día cero"
      subtitle={`Carta robada por ${activePlayer(game).name}`}
      footer={
        <>
          {z.step === 2 && eventOwner(game, 'blocklist') && game.infDiscard.length > 0 && (
            <button type="button" className={btnGhost} onClick={onBlocklist}>
              Usar Lista de bloqueo
            </button>
          )}
          <button type="button" className={btnPrimary} onClick={() => onAct({ type: 'zeroday' })}>
            {z.step === 1 ? 'Revelar la ciudad' : 'Continuar'}
          </button>
        </>
      }
    >
      {z.step === 1 ? (
        <p>Alguien está aprovechando un fallo que aún no tiene parche. Una ciudad recibe tres focos de golpe y la propagación puede acelerarse.</p>
      ) : (
        <>
          <p>
            {node && (
              <>
                <strong>{node.name}</strong> ({THREAT_INFO[node.threat].name}): {z.blocked ? 'Aislamiento o Respuesta la protege y no aparece ningún foco.' : game.patches[node.threat] === 'eradicated' ? 'la amenaza está erradicada y no aparece ningún foco.' : `${z.placed === 0 ? 'ningún foco nuevo' : z.placed === 1 ? '1 foco nuevo' : `${z.placed} focos nuevos`}${z.chain.length > 0 ? ` y ${z.chain.length === 1 ? 'un brote' : `${z.chain.length} brotes encadenados`}` : ''}.`}
              </>
            )}
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-200">
            <li>{RATES[game.rateIndex - 1] === rate(game) ? 'Por ahora se siguen revelando' : 'Desde ahora se revelan'} {rate(game)} ciudades por turno.</li>
            <li>Al continuar, las {game.infDiscard.length} ciudades que ya habían salido vuelven arriba del mazo: serán las próximas.</li>
          </ul>
          {tip && node && (
            <p className="text-sm text-slate-200 border-t border-slate-800 pt-3">
              <strong>Contra {THREAT_INFO[node.threat].name}:</strong> {tip.toLowerCase()}.
            </p>
          )}
        </>
      )}
    </Dialog>
  );
};

export const ForecastDialog: React.FC<{ nodes: NodeId[]; onAct: (a: Action) => void }> = ({ nodes, onAct }) => {
  const [order, setOrder] = useState(nodes);
  const move = (i: number, d: number) =>
    setOrder((o) => {
      const n = [...o];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  return (
    <Dialog
      title="Análisis predictivo"
      subtitle="La de arriba saldrá primero."
      footer={
        <button type="button" className={btnPrimary} onClick={() => onAct({ type: 'order', nodes: order })}>
          Guardar el orden
        </button>
      }
    >
      <ol className="space-y-2">
        {order.map((id, i) => (
          <li key={id} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 pl-3 pr-1.5 py-1.5 text-sm">
            <span className="w-4 text-slate-300">{i + 1}</span>
            <ThreatIcon threat={NODE[id].threat} />
            <span className="flex-1">{NODE[id].name}</span>
            <button type="button" aria-label={`Subir ${NODE[id].name}`} disabled={i === 0} onClick={() => move(i, -1)} className="w-9 h-9 inline-flex items-center justify-center rounded hover:bg-slate-700 disabled:opacity-30">
              <ArrowUp className="w-4 h-4" />
            </button>
            <button type="button" aria-label={`Bajar ${NODE[id].name}`} disabled={i === order.length - 1} onClick={() => move(i, 1)} className="w-9 h-9 inline-flex items-center justify-center rounded hover:bg-slate-700 disabled:opacity-30">
              <ArrowDown className="w-4 h-4" />
            </button>
          </li>
        ))}
      </ol>
    </Dialog>
  );
};

export const EventDialog: React.FC<Base & { event: EventId; onPickCity: (pick: { kind: 'express' } | { kind: 'remote'; pawn: number }) => void }> = ({ game, event, onAct, onClose, onPickCity }) => {
  const simple = event === 'maintenance' || event === 'forecast';
  return (
    <Dialog
      title={EVENTS[event].name}
      subtitle="No gasta acción y se puede usar en cualquier momento."
      onClose={onClose}
      footer={
        event === 'express' ? (
          <button type="button" className={btnPrimary} onClick={() => onPickCity({ kind: 'express' })}>
            Elegir ciudad
          </button>
        ) : simple ? (
          <button type="button" className={btnPrimary} onClick={() => onAct({ type: event })}>
            Usar
          </button>
        ) : undefined
      }
    >
      <p>{EVENTS[event].text}</p>
      {event === 'remote' && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">¿A quién quieres mover?</p>
          {game.players.map((p) => (
            <button key={p.id} type="button" className={rowBtn} onClick={() => onPickCity({ kind: 'remote', pawn: p.id })}>
              {p.name}, en {NODE[p.at].name}
            </button>
          ))}
        </div>
      )}
      {event === 'blocklist' && (
        <div className="grid grid-cols-2 gap-2">
          {game.infDiscard.length === 0 && <p className="col-span-2 text-sm text-slate-300">Ahora no hay ninguna ciudad que retirar.</p>}
          {game.infDiscard.map((id) => (
            <button key={id} type="button" className={rowBtn} onClick={() => onAct({ type: 'blocklist', node: id })}>
              <ThreatIcon threat={NODE[id].threat} /> {NODE[id].name}
            </button>
          ))}
        </div>
      )}
    </Dialog>
  );
};

export const ReplaceDialog: React.FC<{ game: GameState; onPick: (id: NodeId) => void; onClose: () => void }> = ({ game, onPick, onClose }) => (
  <Dialog title={`Ya hay ${MAX_SOCS} SOC`} subtitle="Para abrir otro hay que cerrar uno. ¿Cuál?" onClose={onClose}>
    <div className="space-y-2">
      {socNodes(game).map((id) => (
        <button key={id} type="button" className={rowBtn} onClick={() => onPick(id)}>
          Cerrar el de {NODE[id].name}
        </button>
      ))}
    </div>
  </Dialog>
);

export const DiscardDialog: React.FC<{ game: GameState; onClose: () => void }> = ({ game, onClose }) => (
  <Dialog title="Ciudades que ya han salido" subtitle="Cuando llegue un día cero, volverán arriba del mazo." onClose={onClose} wide>
    <div className="grid sm:grid-cols-2 gap-4">
      {THREATS.map((t) => {
        const ids = game.infDiscard.filter((id) => NODE[id].threat === t);
        return (
          <section key={t}>
            <h3 className="font-semibold text-sm flex items-center gap-1.5">
              <ThreatIcon threat={t} /> {THREAT_INFO[t].name}
            </h3>
            <p className="text-sm text-slate-300 mt-1">{ids.length > 0 ? ids.map((id) => NODE[id].name).join(', ') : 'Ninguna.'}</p>
          </section>
        );
      })}
    </div>
    {game.removed.length > 0 && <p className="text-sm text-slate-300">Retirada con Lista de bloqueo: {game.removed.map((id) => NODE[id].name).join(', ')}.</p>}
  </Dialog>
);

export const ThreatDialog: React.FC<{ threat: Threat; onClose: () => void }> = ({ threat, onClose }) => {
  const sheet = THREAT_SHEETS[threat];
  return (
    <Dialog title={THREAT_INFO[threat].name} subtitle={`En el tablero, ${THREAT_INFO[threat].region}`} onClose={onClose} wide>
      <p>{sheet.what}</p>
      <div className="grid sm:grid-cols-2 gap-4 text-sm">
        <section>
          <h3 className="font-semibold mb-1.5">Señales</h3>
          <ul className="list-disc pl-5 space-y-1 text-slate-200">{sheet.signs.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
        <section>
          <h3 className="font-semibold mb-1.5">Cómo defenderse</h3>
          <ul className="list-disc pl-5 space-y-1 text-slate-200">{sheet.defend.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      </div>
      <section className="text-sm">
        <h3 className="font-semibold mb-1.5">Técnicas en MITRE ATT&CK</h3>
        <ul className="space-y-1">
          {sheet.mitre.map(([id, name]) => (
            <li key={id}>
              <a className="font-mono text-cyan-300 underline hover:text-cyan-200" href={`https://attack.mitre.org/techniques/${id.replace('.', '/')}/`} target="_blank" rel="noopener">
                {id}
              </a>{' '}
              {name}
            </li>
          ))}
        </ul>
      </section>
    </Dialog>
  );
};

const H: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section>
    <h3 className="font-semibold mb-1">{title}</h3>
    <div className="text-sm text-slate-200 space-y-1.5">{children}</div>
  </section>
);

export const HelpDialog: React.FC<{ game: GameState; onThreat: (t: Threat) => void; onClose: () => void }> = ({ game, onThreat, onClose }) => (
  <Dialog title="Cómo se juega" onClose={onClose} wide>
    <H title="Objetivo">
      <p>Desarrollad los cuatro parches. Ganáis o perdéis todo el equipo.</p>
      <p>
        Se pierde al llegar a {MAX_OUTBREAKS} brotes, si una amenaza pasa de {MAX_FOCI} focos o si no quedan cartas que robar.
      </p>
    </H>
    <H title="Cada turno">
      <ol className="list-decimal pl-5 space-y-1.5">
        <li>
          <strong>Cuatro acciones.</strong> Moverse, limpiar un foco, abrir un SOC, entregar una carta o desarrollar un parche.
        </li>
        <li>
          <strong>Robar dos cartas.</strong> En la mano caben {MAX_HAND}. Entre ellas puede salir un día cero.
        </li>
        <li>
          <strong>Propagación.</strong> Se revelan varias ciudades y cada una recibe un foco. Si ya tenía tres, hay un brote: cada ciudad conectada recibe uno.
        </li>
      </ol>
    </H>
    <H title="Moverse">
      <p>Pulsa una ciudad con borde discontinuo para ir allí. Con otra ciudad verás si puedes llegar gastando una carta: la del destino, o la de la ciudad donde estás para ir a cualquier parte. Entre dos SOC se viaja sin carta.</p>
    </H>
    <H title="SOC, cartas y parches">
      <p>Para abrir un SOC gastas la carta de la ciudad donde estás. Para entregar o pedir una carta, las dos personas tienen que estar en la ciudad de esa carta.</p>
      <p>El parche se desarrolla en un SOC con {CARDS_FOR_PATCH} cartas de la misma amenaza. Después, una sola acción limpia todos sus focos de la ciudad. Si no queda ninguno en el mapa, queda erradicada.</p>
    </H>
    <H title="El equipo">
      <ul className="space-y-1">
        {game.players.map((p) => (
          <li key={p.id}>
            <strong>
              {p.name}, {ROLES[p.role].name}:
            </strong>{' '}
            {ROLES[p.role].text}
          </li>
        ))}
      </ul>
    </H>
    <H title="Las amenazas">
      <div className="flex flex-wrap gap-2">
        {THREATS.map((t) => (
          <button key={t} type="button" onClick={() => onThreat(t)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-3 py-2 hover:border-cyan-400">
            <ThreatIcon threat={t} /> {THREAT_INFO[t].name}
          </button>
        ))}
      </div>
    </H>
  </Dialog>
);

export const EndDialog: React.FC<{ game: GameState; onInspect: () => void; onNew: () => void }> = ({ game, onInspect, onNew }) => {
  const won = game.status === 'won';
  const patches = THREATS.filter((t) => game.patches[t] !== 'none').length;
  const threat = game.lossThreat ? THREAT_INFO[game.lossThreat].name : '';
  const why = won
    ? `Los cuatro parches están listos en ${game.turn} turnos.`
    : game.lossReason === 'outbreaks'
      ? `Se ha llegado a ${MAX_OUTBREAKS} brotes.`
      : game.lossReason === 'foci'
        ? `${threat} ha superado los ${MAX_FOCI} focos.`
        : 'No quedaban cartas que robar.';
  const lesson = won
    ? 'Repartir el trabajo, compartir información y parchear pronto también es lo que frena un incidente real.'
    : game.lossReason === 'outbreaks'
      ? 'Las ciudades con tres focos son las que brotan. «Ver riesgo» indica cuáles pueden salir en la próxima propagación.'
      : game.lossReason === 'foci'
        ? 'Los focos se reparten poco a poco y es fácil no verlo. Limpiad varias ciudades de la amenaza que más tenga, aunque ninguna parezca grave.'
        : 'El tiempo también cuenta: decidid pronto quién reúne las cartas de cada amenaza y quedad para entregarlas.';
  const { stats } = game;
  const scenario = SCENARIOS[game.scenario];
  return (
    <Dialog
      title={won ? 'Brote contenido' : 'La red ha caído'}
      subtitle={why}
      wide
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onInspect}>
            Ver el mapa
          </button>
          <button type="button" className={btnPrimary} onClick={onNew}>
            Nueva partida
          </button>
        </>
      }
    >
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 text-sm">
        {(
          [
            ['Parches', `${patches} de 4`],
            ['Brotes', `${game.outbreaks} de ${MAX_OUTBREAKS}`],
            ['Cadena más larga', stats.longestChain],
            ['Días cero', stats.zerodays],
            ['Focos limpiados', stats.removed],
            ['SOC abiertos', stats.socs],
            ['Eventos usados', stats.events],
            ['Preguntas acertadas', stats.quizAsked.length > 0 ? `${stats.quizRight} de ${stats.quizAsked.length}` : 'ninguna hecha'],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt className="text-slate-300">{k}</dt>
            <dd className="font-semibold text-lg">{v}</dd>
          </div>
        ))}
      </dl>
      <ul className="text-sm text-slate-200 border-t border-slate-800 pt-3 space-y-1">
        {game.players.map((p) => (
          <li key={p.id}>
            <strong>{p.name}</strong> ({ROLES[p.role].name}): {p.removed} {p.removed === 1 ? 'foco limpiado' : 'focos limpiados'} y {p.patches} {p.patches === 1 ? 'parche' : 'parches'}.
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-200 border-t border-slate-800 pt-3">{lesson}</p>
      {scenario.lesson && (
        <p className="text-sm text-slate-200">
          <strong>
            {scenario.name} ({scenario.year}).
          </strong>{' '}
          {scenario.lesson}
        </p>
      )}
    </Dialog>
  );
};
