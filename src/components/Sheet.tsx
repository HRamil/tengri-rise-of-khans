import type { ReactNode } from 'react';
import { Modal, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * A pop-up window that keeps clear of the phone's status bar and navigation bar.
 * Android draws apps edge to edge, and a plain <Modal> opens in its own window
 * that runs under the system bars — buttons at the bottom ended up under the
 * navigation bar where they couldn't be tapped.
 */
export function Sheet({
  visible,
  onClose,
  children,
  animation = 'slide',
  full,
  center = true,
  style,
}: {
  visible: boolean;
  onClose?: () => void;
  children: ReactNode;
  animation?: 'slide' | 'fade' | 'none';
  /** cover the whole screen with an opaque background (no dimmed backdrop) */
  full?: boolean;
  center?: boolean;
  style?: ViewStyle;
}) {
  const inset = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent={!full}
      animationType={animation}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View
        style={[
          full ? styles.full : styles.backdrop,
          center && { justifyContent: 'center' },
          { paddingTop: inset.top + 10, paddingBottom: inset.bottom + 10, paddingLeft: inset.left + 12, paddingRight: inset.right + 12 },
          style,
        ]}
      >
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(8,10,26,0.72)' },
  full: { flex: 1, backgroundColor: '#121733' },
});
