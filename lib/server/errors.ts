/** An error whose message is safe to return to the browser, with an HTTP status. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(404, "not_found", message);
  }
}

/** Input the owner can fix; the message is shown next to the form. */
export class ValidationError extends AppError {
  constructor(message: string) {
    super(400, "invalid_request", message);
  }
}
