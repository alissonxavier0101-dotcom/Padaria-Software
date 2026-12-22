import { Modal, Button } from 'antd';
import { useEffect, useRef, useState } from 'react';

type ButtonPropsWithoutColor = Omit<React.ComponentProps<typeof Button>, 'color'>;

interface ModalWrapperProps {
  open: boolean;
  onClose: () => void;
  onConfirm?: () => void | Promise<void>;
  title: string;
  children: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  width?: number | string;
  fullScreenOnMobile?: boolean;
  destroyOnHidden?: boolean;
  centered?: boolean;
  footer?: React.ReactNode;
  okButtonProps?: ButtonPropsWithoutColor;
  cancelButtonProps?: ButtonPropsWithoutColor;
  forceRender?: boolean;
}

export default function ModalWrapper({
  open,
  onClose,
  onConfirm,
  title,
  children,
  confirmText = 'Salvar',
  cancelText = 'Cancelar',
  loading = false,
  width = 560,
  fullScreenOnMobile = true,
  destroyOnHidden = true,
  centered = true,
  footer,
  okButtonProps,
  cancelButtonProps,
  forceRender = false,
}: ModalWrapperProps) {
  const [isMobile, setIsMobile] = useState(false);
  const initialFocusRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => initialFocusRef.current?.focus(), 100);
    }
  }, [open]);

  const defaultFooter = (
    <>
      <Button
        key="cancel"
        onClick={onClose}
        {...cancelButtonProps}
        type="default"
      >
        {cancelText}
      </Button>
      <Button
        key="confirm"
        loading={loading}
        ref={initialFocusRef}
        onClick={onConfirm}
        {...okButtonProps}
        type="primary"
      >
        {confirmText}
      </Button>
    </>
  );

  // Para mobile fullscreen, usamos width 100% e maxWidth none
  const isFullScreen = isMobile && fullScreenOnMobile;
  const modalWidth = isFullScreen ? '100%' : width;
  const modalStyles = isFullScreen
    ? {
        content: {
          borderRadius: 0,
          padding: 0,
          maxWidth: '100vw',
          height: '100dvh',
          display: 'flex',
          flexDirection: 'column' as const,
        },
        header: {
          borderRadius: 0,
          background: 'var(--ant-bg-layout)',
          borderBottom: '1px solid var(--ant-border)',
          padding: '12px 16px',
          marginBottom: 0,
        },
        body: {
          padding: 16,
          flex: 1,
          overflowY: 'auto' as const,
        },
        footer: {
          borderRadius: 0,
          background: 'var(--ant-bg-layout)',
          borderTop: '1px solid var(--ant-border)',
          padding: '12px 16px',
          marginTop: 0,
        },
      }
    : {
        content: { borderRadius: 10, padding: 0 },
        header: {
          borderRadius: '10px 10px 0 0',
          background: 'var(--ant-bg-layout)',
          borderBottom: '1px solid var(--ant-border)',
          padding: '16px 24px',
        },
        body: { padding: 24 },
        footer: {
          borderRadius: '0 0 10px 10px',
          background: 'var(--ant-bg-layout)',
          borderTop: '1px solid var(--ant-border)',
          padding: '16px 24px',
        },
      };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={onConfirm}
      title={title}
      width={modalWidth}
      rootClassName="modal-wrapper"
      style={
        isFullScreen
          ? { top: 0, margin: 0, paddingBottom: 0, maxWidth: '100vw' }
          : undefined
      }
      destroyOnHidden={destroyOnHidden}
      centered={centered && !isFullScreen}
      maskClosable={!loading}
      okText={confirmText}
      cancelText={cancelText}
      confirmLoading={loading}
      footer={footer ?? defaultFooter}
      styles={modalStyles}
      forceRender={forceRender}
    >
      {children}
    </Modal>
  );
}