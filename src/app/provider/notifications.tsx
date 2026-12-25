import { NotificationListScreen } from '@/components/notifications/NotificationListScreen';
import { useProviderNotifications } from '@/features/notifications/useNotifications';

export default function ProviderNotificationsScreen() {
  const {
    items,
    unreadCount,
    isLoading,
    isRefetching,
    refetch,
    markRead,
    markAllRead,
    deleteItem,
    clearAll,
  } = useProviderNotifications();

  return (
    <NotificationListScreen
      items={items}
      unreadCount={unreadCount}
      isLoading={isLoading}
      isRefetching={isRefetching}
      onRefresh={() => {
        void refetch();
      }}
      onMarkRead={markRead}
      onMarkAllRead={markAllRead}
      onDelete={deleteItem}
      onClearAll={clearAll}
      emptyDescription="Incoming booking requests, patient messages, visit confirmations, and refund requests will appear here."
    />
  );
}
