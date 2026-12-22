import log from 'electron-log/main';

log.transports.file.level = 'info';
log.transports.file.maxSize = 5 * 1024 * 1024;

// Without this, Electron shows an uncaught error in a dialog but writes it
// nowhere, and prints an unhandled rejection to a console that no user has.
log.errorHandler.startCatching();

export default log;
