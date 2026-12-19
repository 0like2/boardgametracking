import Image from "next/image";
import { MapPin } from "lucide-react";
import { coverSrc, playersText, timeText, type Game } from "@/lib/games";
import type { ShelfLocation } from "@/lib/shelf";
import { shelfLabel } from "@/lib/shelf-order";

type Props = {
  games: Game[];
  locations?: Map<string, ShelfLocation>;
  open: (game: Game, box: HTMLImageElement | null) => void;
  selected?: string;
};

export function GameShelf({ games, locations, open, selected }: Props) {
  return <section className="game-shelf" aria-label="보드게임 책장">
    <div className="shelf-rows">
      {games.map(game => {
        const spot = locations?.get(game.id);
        const label = spot ? shelfLabel(spot) : playersText(game) + " · " + timeText(game);
        return <article key={game.id} className="shelf-cell">
          <button type="button" className="shelf-pick" aria-haspopup="dialog"
            aria-label={`${game.nameKr} 꺼내기 · ${label}`} data-taken={selected === game.id}
            onClick={e => open(game, e.currentTarget.querySelector("img"))}>
            <span className="box-space">
              <span className="game-box">
                <Image src={coverSrc(game)} alt={game.nameKr} width={210} height={210}
                  sizes="(max-width: 600px) 30vw, 180px" draggable={false}/>
              </span>
            </span>
            <span className="shelf-caption">
              <strong title={game.nameKr}>{game.nameKr}</strong>
              <span className="shelf-label" title={label}>
                {spot && <MapPin size={12} aria-hidden/>}<span>{label}</span>
              </span>
            </span>
          </button>
        </article>;
      })}
    </div>
  </section>;
}
