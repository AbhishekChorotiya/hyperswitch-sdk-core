// Hand-written wire type for the backend's error envelope.
export interface ErrorResponseWire {
  readonly error: ErrorDetailsWire;
}

export interface ErrorDetailsWire {
  readonly code: string;
}

export type ErrorResponseNotInSpec = never;
