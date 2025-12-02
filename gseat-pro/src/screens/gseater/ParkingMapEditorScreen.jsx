// 📂 gseat-pro/src/screens/gseater/ParkingMapEditorScreen.jsx
import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, Alert, Text, TouchableOpacity, Platform } from 'react-native';
import MapView, { Polygon, Marker } from 'react-native-maps';
import { Appbar, Button, PaperProvider, TextInput, Dialog, Portal } from 'react-native-paper';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';

import ParkingLocationService from '../../services/ParkingLocationService';
import { COLORS, SIZES } from '../../constants/theme';
import Logger from '../../lib/Logger';

const ParkingMapEditorScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { locationId, locationCoordinates } = route.params;

  const [region, setRegion] = useState(null);
  const [zones, setZones] = useState([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [drawingZone, setDrawingZone] = useState(null);
  const [selectedZoneId, setSelectedZoneId] = useState(null);
  
  const [dialogVisible, setDialogVisible] = useState(false);
  const [currentZoneName, setCurrentZoneName] = useState('');
  const [zoneNameError, setZoneNameError] = useState('');

  const initialRegion = {
    latitude: locationCoordinates?.latitude || 39.9526,
    longitude: locationCoordinates?.longitude || -75.1652,
    latitudeDelta: 0.005,
    longitudeDelta: 0.005,
  };

  const fetchZones = useCallback(async () => {
    try {
      const layout = await ParkingLocationService.getParkingLayout(locationId);
      if (layout && layout.zones) {
        const zonesWithIds = layout.zones.map(z => ({ ...z, id: z.id || Math.random().toString() }));
        setZones(zonesWithIds);
      }
    } catch (error) {
      Logger.error('ParkingMapEditorScreen::fetchZones', 'Failed to fetch parking zones', { error });
      Alert.alert('Error', 'Could not load parking zones.');
    }
  }, [locationId]);

  useEffect(() => {
    setRegion(initialRegion);
    fetchZones();
  }, [locationId, fetchZones]);

  const handleMapPress = (e) => {
    if (!isEditMode || !drawingZone) return;

    const { coordinate } = e.nativeEvent;
    setDrawingZone(prev => ({
      ...prev,
      coordinates: [...prev.coordinates, coordinate],
    }));
  };

  const handleToggleEditMode = () => {
    if (isEditMode) {
      // If exiting edit mode, clear any unfinished drawings
      setDrawingZone(null);
      setSelectedZoneId(null);
    }
    setIsEditMode(!isEditMode);
  };

  const handleAddNewZone = () => {
    if (drawingZone) {
      Alert.alert('Finish Current Zone', 'Please finish or cancel the current zone before starting a new one.');
      return;
    }
    setSelectedZoneId(null);
    setDrawingZone({
      id: `new_${new Date().getTime()}`,
      name: '',
      coordinates: [],
      color: '#FF0000', // Default color for new zones
    });
  };

  const handleFinishDrawing = () => {
    if (!drawingZone || drawingZone.coordinates.length < 3) {
      Alert.alert('Invalid Shape', 'A parking zone must have at least 3 points.');
      return;
    }
    setCurrentZoneName('');
    setZoneNameError('');
    setDialogVisible(true);
  };
  
  const onConfirmZoneName = () => {
    if (!currentZoneName.trim()) {
        setZoneNameError('Zone name cannot be empty.');
        return;
    }
    setZones(prev => [...prev, { ...drawingZone, name: currentZoneName }]);
    setDrawingZone(null);
    setDialogVisible(false);
    setCurrentZoneName('');
  };

  const handleCancelDrawing = () => {
    setDrawingZone(null);
  };

  const handlePolygonPress = (zoneId) => {
    if (!isEditMode) return;
    setSelectedZoneId(zoneId);
  };

  const handleDeleteSelectedZone = () => {
    if (!selectedZoneId) {
      Alert.alert('No Zone Selected', 'Please select a zone to delete.');
      return;
    }
    Alert.alert(
      'Delete Zone',
      'Are you sure you want to delete this parking zone?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setZones(prev => prev.filter(z => z.id !== selectedZoneId));
            setSelectedZoneId(null);
          },
        },
      ]
    );
  };

  const handleSaveZones = async () => {
    try {
      const result = await ParkingLocationService.updateParkingZones(locationId, zones);
      if (result.success) {
        Alert.alert('Save Successful', 'Parking zones have been updated.');
        navigation.goBack();
      } else {
        throw new Error(result.error || 'An unknown error occurred.');
      }
    } catch (error) {
      Logger.error('ParkingMapEditorScreen::handleSaveZones', 'Failed to save zones', { error });
      Alert.alert('Save Error', `Could not save parking zones: ${error.message}`);
    }
  };
  
  const onPolygonEdit = (e, zoneId) => {
    const { coordinates } = e.nativeEvent;
    if (coordinates) {
        setZones(zones => zones.map(zone => 
            zone.id === zoneId ? { ...zone, coordinates } : zone
        ));
    }
  };

  return (
    <PaperProvider>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Parking Map Editor" subtitle={isEditMode ? 'Editing...' : 'View Mode'} />
        <Appbar.Action
          icon={isEditMode ? 'content-save' : 'pencil'}
          onPress={isEditMode ? handleSaveZones : handleToggleEditMode}
        />
        {isEditMode && <Appbar.Action icon="close-circle" onPress={handleToggleEditMode} />}
      </Appbar.Header>
      <View style={styles.container}>
        {region ? (
          <MapView
            style={styles.map}
            initialRegion={region}
            onPress={handleMapPress}
            provider={MapView.PROVIDER_GOOGLE}
            mapType="satellite"
          >
            {zones.map(zone => (
              <Polygon
                key={zone.id}
                coordinates={zone.coordinates}
                fillColor={selectedZoneId === zone.id ? 'rgba(255, 255, 0, 0.5)' : zone.color || 'rgba(255, 0, 0, 0.3)'}
                strokeColor={selectedZoneId === zone.id ? '#FFFF00' : '#FF0000'}
                strokeWidth={2}
                tappable
                onPress={() => handlePolygonPress(zone.id)}
                editable={selectedZoneId === zone.id}
                onEdit={(e) => onPolygonEdit(e, zone.id)}
              />
            ))}
            {drawingZone && drawingZone.coordinates.length > 0 && (
              <Polygon
                coordinates={drawingZone.coordinates}
                fillColor="rgba(0, 255, 0, 0.3)"
                strokeColor="#00FF00"
              />
            )}
             {drawingZone && drawingZone.coordinates.map((coord, index) => (
                <Marker key={index} coordinate={coord} pinColor="green" />
            ))}
          </MapView>
        ) : (
          <View style={styles.loadingContainer}>
            <Text>Loading Map...</Text>
          </View>
        )}

        {isEditMode && (
          <View style={styles.controlsContainer}>
            {drawingZone ? (
              <>
                <Button mode="contained" onPress={handleFinishDrawing} style={styles.button}>
                  Finish Zone
                </Button>
                <Button mode="outlined" onPress={handleCancelDrawing} style={styles.button}>
                  Cancel
                </Button>
              </>
            ) : (
              <>
                <Button mode="contained" onPress={handleAddNewZone} style={styles.button}>
                  Add New Zone
                </Button>
                <Button 
                  mode="contained" 
                  onPress={handleDeleteSelectedZone} 
                  disabled={!selectedZoneId} 
                  style={styles.button}
                  buttonColor={COLORS.danger}
                >
                  Delete Selected
                </Button>
              </>
            )}
          </View>
        )}
         <Portal>
            <Dialog visible={dialogVisible} onDismiss={() => setDialogVisible(false)}>
                <Dialog.Title>Enter Zone Name</Dialog.Title>
                <Dialog.Content>
                    <TextInput
                        label="Zone Name"
                        value={currentZoneName}
                        onChangeText={setCurrentZoneName}
                        error={!!zoneNameError}
                    />
                    {!!zoneNameError && <Text style={styles.errorText}>{zoneNameError}</Text>}
                </Dialog.Content>
                <Dialog.Actions>
                    <Button onPress={() => setDialogVisible(false)}>Cancel</Button>
                    <Button onPress={onConfirmZoneName}>Confirm</Button>
                </Dialog.Actions>
            </Dialog>
        </Portal>
      </View>
    </PaperProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlsContainer: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    padding: 10,
    borderRadius: SIZES.radius,
  },
  button: {
    flex: 1,
    marginHorizontal: 5,
  },
  errorText: {
    color: COLORS.danger,
    marginTop: 5,
  }
});

export default ParkingMapEditorScreen;
