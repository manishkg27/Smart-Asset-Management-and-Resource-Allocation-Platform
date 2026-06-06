'use strict';

const ASSET_CONDITION = Object.freeze({
  NEW: 'new',
  GOOD: 'good',
  FAIR: 'fair',
  POOR: 'poor',
});

const ASSET_CONDITION_VALUES = Object.values(ASSET_CONDITION);

const RETURN_CONDITION = Object.freeze({
  GOOD: 'good',
  DAMAGED: 'damaged',
  LOST: 'lost',
});

const RETURN_CONDITION_VALUES = Object.values(RETURN_CONDITION);

module.exports = {
  ASSET_CONDITION,
  ASSET_CONDITION_VALUES,
  RETURN_CONDITION,
  RETURN_CONDITION_VALUES,
};
