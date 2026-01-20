/**
 * Error handling middleware
 */
export function errorHandler(err, req, res, next) {
  console.error('Error:', err);

  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'invalid_request',
      error_description: err.message,
    });
  }

  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      error: 'unauthorized',
      error_description: err.message,
    });
  }

  // Default error response
  res.status(err.status || 500).json({
    error: 'server_error',
    error_description: process.env.NODE_ENV === 'development' 
      ? err.message 
      : 'An internal error occurred',
  });
}

/**
 * Not found handler
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'not_found',
    error_description: 'The requested resource was not found',
  });
}
