export interface MutateOptions {
  validate_only: boolean;
  partial_failure: boolean;
}

export type MutateFn<TOp, TResult> = (
  operations: TOp[],
  options: MutateOptions,
) => Promise<TResult>;

export async function withDryRun<TOp, TResult>(
  mutateFn: MutateFn<TOp, TResult>,
  operations: TOp[],
  dryRun: boolean,
): Promise<TResult> {
  return mutateFn(operations, {
    validate_only: dryRun,
    partial_failure: true,
  });
}
