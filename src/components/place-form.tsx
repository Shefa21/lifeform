"use client";

import Image from "next/image";
import { useState } from "react";
import { setCategoryWorld } from "@/actions/log";
import { PLACE_IDS, PLACES, type Kind, type PlaceId } from "@/world/town";
import { ErrorText } from "./error-text";
import { useAction } from "./use-action";

const KINDS: [Kind, string][] = [["more", "More"], ["less", "Less"], ["notice", "Just notice"]];

function PlaceCard({ id, checked, onChange, others }: { id: PlaceId | null; checked: boolean; onChange: () => void; others?: string[] }) {
  return (
    <label className="group block cursor-pointer has-checked:text-lamp has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-lamp">
      <input type="radio" name="place" className="sr-only" checked={checked} onChange={onChange} />
      {id ? <Image src={`/world/places/${id}.webp`} alt="" width={256} height={160} unoptimized className="aspect-8/5 w-full object-cover opacity-75 group-hover:opacity-100 group-has-checked:opacity-100" /> : null}
      <span className="block py-2">
        <span className="say block text-[1.35rem] underline-offset-[0.3em] group-has-checked:underline">{id ? PLACES[id].name : "Nowhere"}</span>
        <span className="block text-base opacity-80">{id ? PLACES[id].note : "Builds nothing"}</span>
        {others ? <span className="block text-base break-words opacity-80">Shared with {others.join(", ")}</span> : null}
      </span>
    </label>
  );
}

export function PlaceForm(props: { id: string; place: PlaceId | null; kind: Kind; target: number | null; sharedWith: Partial<Record<PlaceId, string[]>> }) {
  const [place, setPlace] = useState(props.place), [kind, setKind] = useState(props.kind), [target, setTarget] = useState(props.target === null ? "" : String(props.target));
  const { pending, error, setError, run } = useAction();
  // Free places first, then the ones another category already uses
  const free = PLACE_IDS.filter((p) => !props.sharedWith[p]), used = PLACE_IDS.filter((p) => props.sharedWith[p]);
  const cards = (list: PlaceId[]) => list.map((p) => <PlaceCard key={p} id={p} checked={place === p} onChange={() => setPlace(p)} others={props.sharedWith[p]} />);
  return (
    <form
      method="post"
      className="mt-5 space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        const typed = target.trim().replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
        if (typed && !/^\d{1,5}$/.test(typed)) return setError("Write the target as whole minutes, or leave it empty.");
        run(() => setCategoryWorld(props.id, { place, kind, weekly_target: typed ? Number(typed) : null }));
      }}
    >
      <fieldset>
        <legend className="label">What it builds</legend>
        <p className="hint mb-3">You can change this later. No entry is ever lost.</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3">
          {cards(free)}
          <PlaceCard id={null} checked={place === null} onChange={() => setPlace(null)} />
        </div>
        {used.length ? <><p className="label mt-6">Or join another category</p><div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3">{cards(used)}</div></> : null}
      </fieldset>
      <fieldset>
        <legend className="label">I want</legend>
        <div className="flex flex-wrap">
          {KINDS.map(([k, word]) => (
            <label key={k} className="choice">
              <input type="radio" name="kind" className="sr-only" checked={kind === k} onChange={() => setKind(k)} />
              {word}
            </label>
          ))}
        </div>
        <p className="hint mt-2">{kind === "less" ? "This month's minutes gather as fog over the valley. It hides places, and never harms them." : "Makes no fog."}</p>
      </fieldset>
      <div>
        <label className="label" htmlFor="target">Weekly target in minutes (optional)</label>
        <input id="target" className="field" inputMode="numeric" autoComplete="off" value={target} onChange={(e) => setTarget(e.target.value)} />
      </div>
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="button-main" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
