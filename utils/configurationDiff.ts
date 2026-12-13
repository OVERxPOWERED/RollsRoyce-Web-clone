import { Configuration, VehicleOption, OptionCategory } from '../services/vehicleConfigurationService';
import { formatCurrency, formatNumber } from './advancedFormatters';

export interface OptionChange {
  optionId: string;
  optionName: string;
  category: OptionCategory;
  oldValue: string | boolean | number | null;
  newValue: string | boolean | number | null;
  priceDelta: number;
  oldPrice: number;
  newPrice: number;
}

export interface CompatibilityIssue {
  type: 'mutually_exclusive' | 'requires' | 'incompatible_with' | 'deprecated';
  severity: 'error' | 'warning' | 'info';
  optionId: string;
  optionName: string;
  conflictingOptionId?: string;
  conflictingOptionName?: string;
  message: string;
  resolution?: string;
}

export interface CategoryPriceImpact {
  category: OptionCategory;
  addedPrice: number;
  removedPrice: number;
  modifiedPriceDelta: number;
  netPriceDelta: number;
  changeCount: number;
}

export interface ConfigurationDiff {
  addedOptions: OptionChange[];
  removedOptions: OptionChange[];
  modifiedOptions: OptionChange[];
  totalPriceDelta: number;
  compatibilityIssues: CompatibilityIssue[];
  categoryImpacts: CategoryPriceImpact[];
  summary: {
    totalAdded: number;
    totalRemoved: number;
    totalModified: number;
    netOptionCountChange: number;
  };
}

const CATEGORY_ORDER: OptionCategory[] = ['exterior', 'interior', 'technology', 'performance', 'safety', 'comfort', 'packages'];

const MUTUALLY_EXCLUSIVE_GROUPS: string[][] = [
  ['wheel_19inch', 'wheel_20inch', 'wheel_21inch', 'wheel_22inch'],
  ['paint_metallic', 'paint_pearl', 'paint_matte', 'paint_solid'],
  ['interior_leather', 'interior_vegan', 'interior_cloth', 'interior_alcantara'],
  ['roof_panoramic', 'roof_solid', 'roof_carbon_fiber'],
  ['brake_standard', 'brake_performance', 'brake_ceramic'],
  ['suspension_standard', 'suspension_adaptive', 'suspension_air', 'suspension_sport'],
];

const REQUIRES_MAP: Record<string, string[]> = {
  'wheel_21inch': ['suspension_adaptive', 'suspension_air'],
  'wheel_22inch': ['suspension_air', 'brake_ceramic'],
  'brake_ceramic': ['wheel_20inch', 'wheel_21inch', 'wheel_22inch'],
  'autopilot_enhanced': ['sensor_suite_premium'],
  'autopilot_fsd': ['autopilot_enhanced', 'sensor_suite_premium', 'computer_fsd'],
  'premium_audio': ['sound_system_upgraded'],
  'rear_entertainment': ['premium_connectivity'],
  'heated_rear_seats': ['premium_interior_package'],
  'massage_seats': ['premium_interior_package', 'heated_front_seats'],
  'head_up_display': ['premium_interior_package'],
  'surround_view_camera': ['sensor_suite_premium'],
  'park_assist': ['sensor_suite_standard'],
  'traffic_light_stop': ['autopilot_fsd'],
  'auto_lane_change': ['autopilot_enhanced'],
  'summon': ['autopilot_enhanced'],
  'smart_summon': ['autopilot_fsd'],
};

const INCOMPATIBLE_MAP: Record<string, string[]> = {
  'roof_panoramic': ['roof_rack'],
  'tow_package': ['rear_bike_rack'],
  'performance_tires': ['all_season_tires', 'winter_tires'],
  'track_mode': ['comfort_suspension'],
  'ludicrous_mode': ['standard_range_battery'],
  'plaid_powertrain': ['standard_range_battery', 'long_range_battery'],
};

const DEPRECATED_OPTIONS: Record<string, { replacement: string; message: string }> = {
  'legacy_nav': { replacement: 'nav_premium', message: 'Legacy navigation replaced by Premium Navigation' },
  'legacy_audio': { replacement: 'premium_audio', message: 'Legacy audio system replaced by Premium Audio' },
  'key_fob': { replacement: 'phone_key', message: 'Physical key fob replaced by Phone Key' },
};

function getOptionValue(config: Configuration, optionId: string): string | boolean | number | null {
  for (const category of Object.values(config.options)) {
    const option = category.find(o => o.id === optionId);
    if (option) {
      if (typeof option.selectedValue !== 'undefined') {
        return option.selectedValue;
      }
      return option.selected ?? false;
    }
  }
  return null;
}

function getOptionPrice(config: Configuration, optionId: string): number {
  for (const category of Object.values(config.options)) {
    const option = category.find(o => o.id === optionId);
    if (option) {
      return option.price || 0;
    }
  }
  return 0;
}

function getOptionMetadata(config: Configuration, optionId: string): VehicleOption | null {
  for (const category of Object.values(config.options)) {
    const option = category.find(o => o.id === optionId);
    if (option) return option;
  }
  return null;
}

function getAllOptionIds(config: Configuration): Set<string> {
  const ids = new Set<string>();
  for (const category of Object.values(config.options)) {
    for (const option of category) {
      ids.add(option.id);
    }
  }
  return ids;
}

function getSelectedOptionIds(config: Configuration): Set<string> {
  const ids = new Set<string>();
  for (const category of Object.values(config.options)) {
    for (const option of category) {
      if (option.selected || (typeof option.selectedValue !== 'undefined' && option.selectedValue !== null && option.selectedValue !== false && option.selectedValue !== '')) {
        ids.add(option.id);
      }
    }
  }
  return ids;
}

function getOptionCategory(config: Configuration, optionId: string): OptionCategory {
  for (const [category, options] of Object.entries(config.options)) {
    if (options.some(o => o.id === optionId)) {
      return category as OptionCategory;
    }
  }
  return 'packages';
}

function detectMutuallyExclusiveIssues(selectedIds: Set<string>, config: Configuration): CompatibilityIssue[] {
  const issues: CompatibilityIssue[] = [];
  
  for (const group of MUTUALLY_EXCLUSIVE_GROUPS) {
    const selectedInGroup = group.filter(id => selectedIds.has(id));
    if (selectedInGroup.length > 1) {
      for (let i = 0; i < selectedInGroup.length; i++) {
        const optionId = selectedInGroup[i];
        const option = getOptionMetadata(config, optionId);
        const conflictingIds = selectedInGroup.filter((_, idx) => idx !== i);
        
        for (const conflictingId of conflictingIds) {
          const conflictingOption = getOptionMetadata(config, conflictingId);
          issues.push({
            type: 'mutually_exclusive',
            severity: 'error',
            optionId,
            optionName: option?.name || optionId,
            conflictingOptionId: conflictingId,
            conflictingOptionName: conflictingOption?.name || conflictingId,
            message: `${option?.name || optionId} is mutually exclusive with ${conflictingOption?.name || conflictingId}`,
            resolution: `Select only one option from: ${selectedInGroup.map(id => getOptionMetadata(config, id)?.name || id).join(', ')}`,
          });
        }
      }
    }
  }
  
  return issues;
}

function detectRequiresIssues(selectedIds: Set<string>, config: Configuration): CompatibilityIssue[] {
  const issues: CompatibilityIssue[] = [];
  
  for (const [optionId, requiredIds] of Object.entries(REQUIRES_MAP)) {
    if (selectedIds.has(optionId)) {
      for (const requiredId of requiredIds) {
        if (!selectedIds.has(requiredId)) {
          const option = getOptionMetadata(config, optionId);
          const requiredOption = getOptionMetadata(config, requiredId);
          issues.push({
            type: 'requires',
            severity: 'error',
            optionId,
            optionName: option?.name || optionId,
            conflictingOptionId: requiredId,
            conflictingOptionName: requiredOption?.name || requiredId,
            message: `${option?.name || optionId} requires ${requiredOption?.name || requiredId} to be selected`,
            resolution: `Add ${requiredOption?.name || requiredId} to the configuration`,
          });
        }
      }
    }
  }
  
  return issues;
}

function detectIncompatibleIssues(selectedIds: Set<string>, config: Configuration): CompatibilityIssue[] {
  const issues: CompatibilityIssue[] = [];
  
  for (const [optionId, incompatibleIds] of Object.entries(INCOMPATIBLE_MAP)) {
    if (selectedIds.has(optionId)) {
      for (const incompatibleId of incompatibleIds) {
        if (selectedIds.has(incompatibleId)) {
          const option = getOptionMetadata(config, optionId);
          const incompatibleOption = getOptionMetadata(config, incompatibleId);
          issues.push({
            type: 'incompatible_with',
            severity: 'error',
            optionId,
            optionName: option?.name || optionId,
            conflictingOptionId: incompatibleId,
            conflictingOptionName: incompatibleOption?.name || incompatibleId,
            message: `${option?.name || optionId} is incompatible with ${incompatibleOption?.name || incompatibleId}`,
            resolution: `Remove either ${option?.name || optionId} or ${incompatibleOption?.name || incompatibleId}`,
          });
        }
      }
    }
  }
  
  return issues;
}

function detectDeprecatedIssues(selectedIds: Set<string>, config: Configuration): CompatibilityIssue[] {
  const issues: CompatibilityIssue[] = [];
  
  for (const [optionId, info] of Object.entries(DEPRECATED_OPTIONS)) {
    if (selectedIds.has(optionId)) {
      const option = getOptionMetadata(config, optionId);
      issues.push({
        type: 'deprecated',
        severity: 'warning',
        optionId,
        optionName: option?.name || optionId,
        message: info.message,
        resolution: `Consider replacing with ${info.replacement}`,
      });
    }
  }
  
  return issues;
}

function checkCompatibility(config: Configuration): CompatibilityIssue[] {
  const selectedIds = getSelectedOptionIds(config);
  const issues: CompatibilityIssue[] = [];
  
  issues.push(...detectMutuallyExclusiveIssues(selectedIds, config));
  issues.push(...detectRequiresIssues(selectedIds, config));
  issues.push(...detectIncompatibleIssues(selectedIds, config));
  issues.push(...detectDeprecatedIssues(selectedIds, config));
  
  return issues;
}

function calculateCategoryImpacts(
  addedOptions: OptionChange[],
  removedOptions: OptionChange[],
  modifiedOptions: OptionChange[]
): CategoryPriceImpact[] {
  const categoryMap = new Map<OptionCategory, CategoryPriceImpact>();
  
  for (const category of CATEGORY_ORDER) {
    categoryMap.set(category, {
      category,
      addedPrice: 0,
      removedPrice: 0,
      modifiedPriceDelta: 0,
      netPriceDelta: 0,
      changeCount: 0,
    });
  }
  
  for (const change of addedOptions) {
    const impact = categoryMap.get(change.category)!;
    impact.addedPrice += change.newPrice;
    impact.netPriceDelta += change.priceDelta;
    impact.changeCount++;
  }
  
  for (const change of removedOptions) {
    const impact = categoryMap.get(change.category)!;
    impact.removedPrice += change.oldPrice;
    impact.netPriceDelta += change.priceDelta;
    impact.changeCount++;
  }
  
  for (const change of modifiedOptions) {
    const impact = categoryMap.get(change.category)!;
    impact.modifiedPriceDelta += change.priceDelta;
    impact.netPriceDelta += change.priceDelta;
    impact.changeCount++;
  }
  
  return Array.from(categoryMap.values()).filter(impact => impact.changeCount > 0);
}

export function diffConfigurations(oldConfig: Configuration, newConfig: Configuration): ConfigurationDiff {
  const oldSelectedIds = getSelectedOptionIds(oldConfig);
  const newSelectedIds = getSelectedOptionIds(newConfig);
  
  const allOptionIds = new Set([...getAllOptionIds(oldConfig), ...getAllOptionIds(newConfig)]);
  
  const addedOptions: OptionChange[] = [];
  const removedOptions: OptionChange[] = [];
  const modifiedOptions: OptionChange[] = [];
  
  for (const optionId of allOptionIds) {
    const wasSelected = oldSelectedIds.has(optionId);
    const isSelected = newSelectedIds.has(optionId);
    
    const oldValue = wasSelected ? getOptionValue(oldConfig, optionId) : null;
    const newValue = isSelected ? getOptionValue(newConfig, optionId) : null;
    const oldPrice = wasSelected ? getOptionPrice(oldConfig, optionId) : 0;
    const newPrice = isSelected ? getOptionPrice(newConfig, optionId) : 0;
    
    const category = getOptionCategory(newConfig, optionId) || getOptionCategory(oldConfig, optionId);
    const metadata = getOptionMetadata(newConfig, optionId) || getOptionMetadata(oldConfig, optionId);
    const optionName = metadata?.name || optionId;
    
    if (!wasSelected && isSelected) {
      addedOptions.push({
        optionId,
        optionName,
        category,
        oldValue: null,
        newValue,
        priceDelta: newPrice,
        oldPrice: 0,
        newPrice,
      });
    } else if (wasSelected && !isSelected) {
      removedOptions.push({
        optionId,
        optionName,
        category,
        oldValue,
        newValue: null,
        priceDelta: -oldPrice,
        oldPrice,
        newPrice: 0,
      });
    } else if (wasSelected && isSelected) {
      const valueChanged = JSON.stringify(oldValue) !== JSON.stringify(newValue);
      const priceChanged = oldPrice !== newPrice;
      
      if (valueChanged || priceChanged) {
        modifiedOptions.push({
          optionId,
          optionName,
          category,
          oldValue,
          newValue,
          priceDelta: newPrice - oldPrice,
          oldPrice,
          newPrice,
        });
      }
    }
  }
  
  const totalPriceDelta = 
    addedOptions.reduce((sum, o) => sum + o.priceDelta, 0) +
    removedOptions.reduce((sum, o) => sum + o.priceDelta, 0) +
    modifiedOptions.reduce((sum, o) => sum + o.priceDelta, 0);
  
  const compatibilityIssues = checkCompatibility(newConfig);
  
  const categoryImpacts = calculateCategoryImpacts(addedOptions, removedOptions, modifiedOptions);
  
  return {
    addedOptions,
    removedOptions,
    modifiedOptions,
    totalPriceDelta,
    compatibilityIssues,
    categoryImpacts,
    summary: {
      totalAdded: addedOptions.length,
      totalRemoved: removedOptions.length,
      totalModified: modifiedOptions.length,
      netOptionCountChange: addedOptions.length - removedOptions.length,
    },
  };
}

export function formatDiffForDisplay(diff: ConfigurationDiff, locale: string = 'en-US'): string {
  const lines: string[] = [];
  
  lines.push('=== Configuration Comparison ===');
  lines.push('');
  
  lines.push(`Summary:`);
  lines.push(`  Added: ${diff.summary.totalAdded}`);
  lines.push(`  Removed: ${diff.summary.totalRemoved}`);
  lines.push(`  Modified: ${diff.summary.totalModified}`);
  lines.push(`  Net Option Change: ${diff.summary.netOptionCountChange >= 0 ? '+' : ''}${diff.summary.netOptionCountChange}`);
  lines.push(`  Total Price Delta: ${formatCurrency(diff.totalPriceDelta, locale)}`);
  lines.push('');
  
  if (diff.addedOptions.length > 0) {
    lines.push('Added Options:');
    for (const change of diff.addedOptions) {
      lines.push(`  + ${change.optionName} (${change.category})`);
      lines.push(`    Value: ${formatValue(change.newValue)}`);
      lines.push(`    Price: ${formatCurrency(change.newPrice, locale)}`);
    }
    lines.push('');
  }
  
  if (diff.removedOptions.length > 0) {
    lines.push('Removed Options:');
    for (const change of diff.removedOptions) {
      lines