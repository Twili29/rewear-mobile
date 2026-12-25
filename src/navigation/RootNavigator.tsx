import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Heart, Home, MessageCircle, Package, Plus } from 'lucide-react-native';
import { FONTS, PASTEL_ACCENTS } from '../constants/theme';
import { useTheme } from '../context/ThemeContext';
import { AddressesScreen } from '../screens/AddressesScreen';
import { ChatDetailScreen } from '../screens/ChatDetailScreen';
import { ChatsListScreen } from '../screens/ChatsListScreen';
import { CheckoutScreen } from '../screens/CheckoutScreen';
import { DemoPaymentScreen } from '../screens/DemoPaymentScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ListingScreen } from '../screens/ListingScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { OrdersListScreen } from '../screens/OrdersListScreen';
import { OrderTrackingScreen } from '../screens/OrderTrackingScreen';
import { ProductDetailsScreen } from '../screens/ProductDetailsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { SavedScreen } from '../screens/SavedScreen';
import { SellScreen } from '../screens/SellScreen';
import { RootStackParamList, TabParamList } from '../types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function MainTabs() {
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.secondary,
        tabBarLabelStyle: {
          fontFamily: FONTS.bodySemiBold,
          fontSize: 12,
          marginBottom: Platform.OS === 'android' ? 4 : 0,
        },
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 84 : 66,
          paddingTop: 6,
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home size={size - 1} color={color} strokeWidth={2.1} />,
        }}
      />
      <Tab.Screen
        name="SavedTab"
        component={SavedScreen}
        options={{
          title: 'Saved',
          tabBarIcon: ({ color, size }) => <Heart size={size - 1} color={color} strokeWidth={2.1} />,
        }}
      />
      <Tab.Screen
        name="SellTab"
        component={SellScreen}
        options={{
          title: 'Sell',
          tabBarIcon: () => (
            <View style={styles.sellBubble}>
              <Plus size={20} color={PASTEL_ACCENTS.onPastel} strokeWidth={2.5} />
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="ChatsTab"
        component={ChatsListScreen}
        options={{
          title: 'Chats',
          tabBarIcon: ({ color, size }) => (
            <MessageCircle size={size - 1} color={color} strokeWidth={2.1} />
          ),
        }}
      />
      <Tab.Screen
        name="OrdersTab"
        component={OrdersListScreen}
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, size }) => <Package size={size - 1} color={color} strokeWidth={2.1} />,
        }}
      />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { colors, resolvedTheme } = useTheme();

  const navTheme = {
    ...(resolvedTheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(resolvedTheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.bg,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      primary: colors.primaryText,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          animationDuration: 180,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="Login" component={LoginScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Listing" component={ListingScreen} />
        <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} />
        {/* Bottom tab bar automatically hidden on ChatDetail because it lives on root stack */}
        <Stack.Screen name="ChatDetail" component={ChatDetailScreen} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} />
        <Stack.Screen name="DemoPayment" component={DemoPaymentScreen} />
        <Stack.Screen name="OrderTracking" component={OrderTrackingScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="Addresses" component={AddressesScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  sellBubble: {
    width: 34,
    height: 30,
    borderRadius: 10,
    backgroundColor: PASTEL_ACCENTS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
