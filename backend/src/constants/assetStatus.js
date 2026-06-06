'use strict';

const ASSET_STATUS = Object.freeze({
  AVAILABLE: 'available',
  MAINTENANCE: 'maintenance',
  RETIRED: 'retired',
  DAMAGED: 'damaged',
});

const ASSET_STATUS_VALUES = Object.values(ASSET_STATUS);

module.exports = { ASSET_STATUS, ASSET_STATUS_VALUES };
