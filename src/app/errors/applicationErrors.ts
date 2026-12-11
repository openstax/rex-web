import { ApplicationError } from '../../helpers/applicationMessageError';

export class UnauthenticatedError extends ApplicationError { }

// the session's launch token expired, so the user has to launch again from where they came from
export class SessionExpiredError extends ApplicationError { }

export class BookNotFoundError extends ApplicationError { }

export class ArchiveBookMissingError extends ApplicationError { }
