import { ApplicationError } from '../../helpers/applicationMessageError';

export class UnauthenticatedError extends ApplicationError { }

export class BookNotFoundError extends ApplicationError { }

export class ArchiveBookMissingError extends ApplicationError { }
