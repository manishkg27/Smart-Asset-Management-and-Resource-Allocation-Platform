'use strict';

const { StatusCodes } = require('http-status-codes');

/**
 * Standard success response envelope.
 *  { success, statusCode, message, data, meta? }
 */
class ApiResponse {
  constructor(statusCode, data, message = 'Success', meta) {
    this.success = true;
    this.statusCode = statusCode;
    this.message = message;
    this.data = data;
    if (meta) this.meta = meta;
  }

  static ok(res, data, message = 'Success', meta) {
    const body = new ApiResponse(StatusCodes.OK, data, message, meta);
    return res.status(StatusCodes.OK).json(body);
  }

  static created(res, data, message = 'Resource created successfully') {
    return res
      .status(StatusCodes.CREATED)
      .json(new ApiResponse(StatusCodes.CREATED, data, message));
  }

  static noContent(res) {
    return res.status(StatusCodes.NO_CONTENT).send();
  }
}

module.exports = ApiResponse;
