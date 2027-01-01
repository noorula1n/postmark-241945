import {
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from "@nestjs/common";
import {
  IsInt,
  IsString,
  IsIn,
  Matches,
  IsOptional,
  Length,
  Min,
} from "class-validator";
import { charter, compile, enabled, flip, key, report } from "./logic";
export class Login {
  @IsIn(["clerk", "inspector", "judge"]) name!: string;
  @IsString() @Length(8, 120) password!: string;
}
export class Command {
  @Matches(/^[A-Za-z0-9_-]{1,80}$/) key!: string;
  @IsInt() @Min(0) version!: number;
  @IsIn(["open", "deliver", "seal", "publish"]) action!: string;
  @IsOptional() @IsInt() @Min(0) start?: number;
  @IsOptional() @IsString() letter?: string;
}
export type State = {
  phase: string;
  version: number;
  letters: string[];
  trace: string[];
};
export function opening(): State {
  return { phase: "Closed", version: 0, letters: [], trace: [] };
}
export function decide(before: State, c: Command, actor: string) {
  if (
    actor !==
    (c.action === "seal"
      ? "inspector"
      : c.action === "publish"
        ? "judge"
        : "clerk")
  )
    throw new ForbiddenException();
  if (before.version !== c.version)
    throw new ConflictException("Refresh the hearing");
  const s = structuredClone(before);
  if (c.action === "open" && s.phase === "Closed") {
    const a = charter.starts[c.start ?? 0];
    if (!a) throw new BadRequestException("Unknown start");
    s.letters = [...a];
    s.trace = [key(a)];
    s.phase = "Active";
  } else if (c.action === "deliver" && s.phase === "Active") {
    if (!c.letter || !enabled(s.letters, compile()).includes(c.letter))
      throw new BadRequestException("No change available");
    s.letters = flip(s.letters, c.letter);
    s.trace.push(key(s.letters));
  } else if (c.action === "seal" && s.phase === "Active") {
    if (
      enabled(s.letters, compile()).length &&
      new Set(s.trace).size === s.trace.length
    )
      throw new ConflictException("Hearing still active");
    s.phase = "Sealed";
  } else if (c.action === "publish" && s.phase === "Sealed")
    s.phase = "Published";
  else throw new ConflictException("Unavailable transition");
  s.version++;
  return s;
}
export function view(s: State) {
  return { ...s, ...report(s.letters, compile()), title: charter.title };
}
