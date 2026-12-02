import Decimal from "decimal.js";
import { z } from "zod";

/** Plain decimal strings keep threshold checks off binary floating point. */
export const plainDecimal = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;
export const plainInteger = /^(?:0|[1-9]\d*)$/;

export function decimal(value: string): Decimal {
  return new Decimal(value);
}

export function isLessThan(value: string, threshold: string): boolean {
  return decimal(value).lessThan(threshold);
}

export function isLessThanOrEqual(value: string, threshold: string): boolean {
  return decimal(value).lessThanOrEqualTo(threshold);
}

export function isGreaterThan(value: string, threshold: string): boolean {
  return decimal(value).greaterThan(threshold);
}

export function isGreaterThanOrEqual(value: string, threshold: string): boolean {
  return decimal(value).greaterThanOrEqualTo(threshold);
}

export function isEqual(value: string, threshold: string): boolean {
  return decimal(value).equals(threshold);
}

export function subtract(value: string, other: string): string {
  return decimal(value).minus(other).toString();
}

export function multiply(value: string, other: string): string {
  return decimal(value).times(other).toString();
}

export function decimalString(max: string, label: string) {
  return z
    .string()
    .regex(plainDecimal, `Enter ${label} as a plain decimal.`)
    .refine((value) => isLessThanOrEqual(value, max), `${label} is above the range this engine accepts.`);
}

export function integerString(max: string, label: string) {
  return z
    .string()
    .regex(plainInteger, `Enter ${label} as a whole number.`)
    .refine((value) => isLessThanOrEqual(value, max), `${label} is above the range this engine accepts.`);
}
