import localforage from 'localforage';
import { supabase } from './supabase';

export interface OfflineMovement {
  client_event_id: string;
  container_id: string;
  movement_type: string;
  new_status: string;
  user_id: string;
  latitude?: number;
  longitude?: number;
  location_accuracy?: number;
  created_at: string;
  synced: boolean;
}

// Initialize local storage
const movementStore = localforage.createInstance({
  name: 'bioblock-offline',
  storeName: 'movements'
});

export const addMovementToQueue = async (movement: OfflineMovement) => {
  try {
    await movementStore.setItem(movement.client_event_id, movement);
    // Intentar sincronizar inmediatamente
    await syncQueue();
  } catch (error) {
    console.error('Error saving to offline queue:', error);
  }
};

export const syncQueue = async () => {
  if (!navigator.onLine) {
    console.log('Offline: Sincronización pausada.');
    return;
  }

  try {
    const keys = await movementStore.keys();
    
    for (const key of keys) {
      const movement = await movementStore.getItem<OfflineMovement>(key);
      if (movement && !movement.synced) {
        // Enviar a Supabase
        const { error } = await supabase.from('movements').insert([
          {
            client_event_id: movement.client_event_id,
            container_id: movement.container_id,
            movement_type: movement.movement_type,
            new_status: movement.new_status,
            user_id: movement.user_id,
            latitude: movement.latitude,
            longitude: movement.longitude,
            location_accuracy: movement.location_accuracy,
            created_at: movement.created_at,
          }
        ]);

        if (!error || error.code === '23505') { 
          // Si fue un éxito, o si falló por Unique Constraint (23505) significa que ya estaba en el servidor
          await movementStore.removeItem(key);
        } else {
          console.error('Error sincronizando movimiento:', error);
        }
      }
    }
  } catch (err) {
    console.error('Error in sync processor:', err);
  }
};

// Event listener para cuando vuelve internet
window.addEventListener('online', syncQueue);
