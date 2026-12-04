import React, { useMemo, useCallback, useEffect } from 'react';
import { FixedSizeList as List, ListChildComponentProps } from 'react-window';
import AutoSizer from 'react-virtualized-auto-sizer';
import { useI18n } from '@/hooks/useI18n';
import { useTelemetry } from '@/hooks/useTelemetry';
import { formatVehiclePrice, formatVehicleSpecs } from '@/utils/formatters';
import { Vehicle, VehicleTrim, VehicleFeature } from '@/types/vehicle';
import { VehicleCard } from '../VehicleCard/VehicleCard';
import { LoadingSkeleton } from '../LoadingSkeleton/LoadingSkeleton';
import { ErrorBoundary } from '../ErrorBoundary/ErrorBoundary';
import styles from './VehicleList.module.css';

interface VehicleListProps {
  vehicles: Vehicle[];
  selectedVehicleId: string | null;
  onVehicleSelect: (vehicleId: string) => void;
  onConfigure: (vehicle: Vehicle, trim: VehicleTrim) => void;
  className?: string;
  'data-testid'?: string;
}

interface VehicleListItemProps {
  index: number;
  style: React.CSSProperties;
  data: {
    vehicles: Vehicle[];
    selectedVehicleId: string | null;
    onVehicleSelect: (vehicleId: string) => void;
    onConfigure: (vehicle: Vehicle, trim: VehicleTrim) => void;
    t: ReturnType<typeof useI18n>['t'];
    formatPrice: ReturnType<typeof useI18n>['formatPrice'];
    formatSpecs: ReturnType<typeof useI18n>['formatSpecs'];
    locale: string;
    trackEvent: ReturnType<typeof useTelemetry>['trackEvent'];
  };
}

const VehicleListItem = React.memo<VehicleListItemProps>(({
  index,
  style,
  data: {
    vehicles,
    selectedVehicleId,
    onVehicleSelect,
    onConfigure,
    t,
    formatPrice,
    formatSpecs,
    locale,
    trackEvent,
  },
}) => {
  const vehicle = vehicles[index];
  const isSelected = vehicle.id === selectedVehicleId;

  const handleSelect = useCallback(() => {
    onVehicleSelect(vehicle.id);
    trackEvent('vehicle_selected', {
      vehicleId: vehicle.id,
      vehicleModel: vehicle.model,
      locale,
    });
  }, [vehicle.id, vehicle.model, onVehicleSelect, trackEvent, locale]);

  const handleConfigure = useCallback((trim: VehicleTrim) => {
    onConfigure(vehicle, trim);
    trackEvent('configure_clicked', {
      vehicleId: vehicle.id,
      trimId: trim.id,
      trimName: trim.name,
      locale,
    });
  }, [vehicle, onConfigure, trackEvent, locale]);

  const formattedPrice = formatVehiclePrice(vehicle.basePrice, vehicle.currency, locale);
  const formattedSpecs = formatVehicleSpecs(vehicle.specifications, locale);

  const featuresByCategory = useMemo(() => {
    const categories: Record<string, VehicleFeature[]> = {};
    vehicle.features.forEach((feature) => {
      if (!categories[feature.category]) {
        categories[feature.category] = [];
      }
      categories[feature.category].push(feature);
    });
    return categories;
  }, [vehicle.features]);

  return (
    <div style={style} className={styles.listItem}>
      <VehicleCard
        vehicle={vehicle}
        isSelected={isSelected}
        onSelect={handleSelect}
        onConfigure={handleConfigure}
        formattedPrice={formattedPrice}
        formattedSpecs={formattedSpecs}
        featuresByCategory={featuresByCategory}
        t={t}
        locale={locale}
        data-testid={`vehicle-card-${vehicle.id}`}
      />
    </div>
  );
});

VehicleListItem.displayName = 'VehicleListItem';

export const VehicleList: React.FC<VehicleListProps> = ({
  vehicles,
  selectedVehicleId,
  onVehicleSelect,
  onConfigure,
  className = '',
  'data-testid': testId = 'vehicle-list',
}) => {
  const { t, locale, formatPrice, formatSpecs } = useI18n();
  const { trackEvent } = useTelemetry();

  const sortedVehicles = useMemo(() => {
    return [...vehicles].sort((a, b) => {
      const nameA = t(`vehicles.${a.model}.name`, { defaultValue: a.model });
      const nameB = t(`vehicles.${b.model}.name`, { defaultValue: b.model });
      return nameA.localeCompare(nameB, locale, { sensitivity: 'base' });
    });
  }, [vehicles, t, locale]);

  const itemData = useMemo(() => ({
    vehicles: sortedVehicles,
    selectedVehicleId,
    onVehicleSelect,
    onConfigure,
    t,
    formatPrice,
    formatSpecs,
    locale,
    trackEvent,
  }), [
    sortedVehicles,
    selectedVehicleId,
    onVehicleSelect,
    onConfigure,
    t,
    formatPrice,
    formatSpecs,
    locale,
    trackEvent,
  ]);

  const ItemRenderer = useCallback(
    ({ index, style }: ListChildComponentProps) => (
      <VehicleListItem index={index} style={style} data={itemData} />
    ),
    [itemData]
  );

  const handleScroll = useCallback(() => {
    trackEvent('vehicle_list_scrolled', { locale });
  }, [trackEvent, locale]);

  useEffect(() => {
    trackEvent('vehicle_list_viewed', {
      vehicleCount: vehicles.length,
      locale,
    });
  }, [vehicles.length, trackEvent, locale]);

  if (vehicles.length === 0) {
    return (
      <div className={styles.emptyState} data-testid={`${testId}-empty`}>
        <p>{t('vehicleList.empty', 'No vehicles available')}</p>
      </div>
    );
  }

  return (
    <ErrorBoundary
      fallback={<div className={styles.error}>{t('vehicleList.error', 'Failed to load vehicles')}</div>}
      onError={(error) => trackEvent('vehicle_list_error', { error: error.message, locale })}
    >
      <div className={`${styles.container} ${className}`} data-testid={testId} onScroll={handleScroll}>
        <AutoSizer disableHeight>
          {({ width }) => (
            <List
              className={styles.virtualList}
              height={600}
              itemCount={sortedVehicles.length}
              itemSize={280}
              width={width}
              itemData={itemData}
              overscanCount={5}
            >
              {ItemRenderer}
            </List>
          )}
        </AutoSizer>
      </div>
    </ErrorBoundary>
  );
};

VehicleList.displayName = 'VehicleList';

export const VehicleListSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => {
  const { t } = useI18n();

  return (
    <div className={styles.container} data-testid="vehicle-list-skeleton" role="status" aria-label={t('vehicleList.loading', 'Loading vehicles')}>
      <AutoSizer disableHeight>
        {({ width }) => (
          <List
            className={styles.virtualList}
            height={600}
            itemCount={count}
            itemSize={280}
            width={width}
          >
            {({ index, style }) => (
              <div style={style} className={styles.listItem} key={index}>
                <LoadingSkeleton variant="vehicleCard" />
              </div>
            )}
          </List>
        )}
      </AutoSizer>
    </div>
  );
};