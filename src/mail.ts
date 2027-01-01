import { Entity, PrimaryColumn, Column } from "typeorm";
import {
  IsIn,
  IsString,
  Min,
  IsInt,
  Length,
  Matches,
  IsArray,
  ArrayMaxSize,
} from "class-validator";
export class Note {
  @Matches(/^[a-zA-Z0-9_-]{1,64}$/) tag!: string;
  @IsInt() @Min(0) version!: number;
  @IsString() @Length(1, 90) text!: string;
  @IsIn(["add", "remove"]) op!: string;
  @IsArray() @ArrayMaxSize(256) @IsString({ each: true }) seen!: string[];
}
@Entity()
export class MarginNote {
  @PrimaryColumn() uid!: string;
  @Column() hearing!: string;
  @Column() actor!: string;
  @Column("simple-json") payload!: Note;
}
@Entity()
export class Dispatch {
  @PrimaryColumn() uid!: string;
  @Column() hearing!: string;
  @Column() version!: number;
  @Column({ default: false }) sent!: boolean;
}
@Entity()
export class Bulletin {
  @PrimaryColumn() uid!: string;
  @Column() hearing!: string;
  @Column() version!: number;
  @Column("simple-json") summary!: object;
}
export function visible(notes: Note[]) {
  // Observed-remove set: a removal wins only over the tags it named, in any arrival order.
  const label = (n: Note, tag: string) =>
    JSON.stringify([n.version, n.text.trim(), tag]);
  const removed = new Set(
    notes
      .filter((n) => n.op === "remove")
      .flatMap((n) => n.seen.map((t) => label(n, t))),
  );
  const active = new Map<string, Note & { tags: string[] }>();
  for (const n of notes) {
    if (n.op !== "add" || removed.has(label(n, n.tag))) continue;
    const k = JSON.stringify([n.version, n.text.trim()]);
    const entry = active.get(k) ?? { ...n, text: n.text.trim(), tags: [] };
    entry.tags.push(n.tag);
    active.set(k, entry);
  }
  return [...active.values()];
}
