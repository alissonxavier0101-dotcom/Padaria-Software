import { Modal, Button } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import { useCallback, useEffect, useRef, useState } from 'react';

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
  const [modal, modalContextHolder] = Modal.useModal();
  const initialFocusRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const baselineRef = useRef<string | null>(null);

  const captureSnapshot = useCallback(() => {
    const root = contentRef.current;
    if (!root) return '';
    const parts: string[] = [];

    root.querySelectorAll('input, textarea, select').forEach((el) => {
      const input = el as HTMLInputElement;
      if (input.classList.contains('ant-select-selection-search-input')) return;
      if (input.type === 'hidden' || input.type === 'file') return;
      const identifier = input.name || input.id || input.getAttribute('aria-label') || input.type;
      if (input.type === 'checkbox' || input.type === 'radio') {
        parts.push(`${identifier}:${input.checked ? '1' : '0'}`);
      } else {
        parts.push(`${identifier}:${input.value}`);
      }
    });

    root
      .querySelectorAll('.ant-select-selection-item, .ant-select-selection-placeholder')
      .forEach((el) => {
        parts.push(`select:${(el.textContent || '').trim()}`);
      });

    root.querySelectorAll('.ant-switch').forEach((el) => {
      parts.push(`switch:${el.getAttribute('aria-checked') || ''}`);
    });

    const text = (root.innerText || root.textContent || '').replace(/\s+/g, ' ').trim();
    parts.push(`text:${text}`);
    return parts.join('|');
  }, []);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (!open) {
      baselineRef.current = null;
      return;
    }
    const timer = window.setTimeout(() => {
      baselineRef.current = captureSnapshot();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open, captureSnapshot]);

  useEffect(() => {
    if (open) {
      setTimeout(() => initialFocusRef.current?.focus(), 100);
    }
  }, [open]);

  const requestClose = () => {
    if (loading) return;
    const baseline = baselineRef.current;
    const current = captureSnapshot();
    if (!baseline || baseline === current) {
      onClose();
      return;
    }
    modal.confirm({
      title: 'Descartar alterações?',
      content: 'Há informações preenchidas que ainda não foram salvas. Deseja fechar e descartar essas alterações?',
      okText: 'Descartar e fechar',
      cancelText: 'Continuar editando',
      okButtonProps: { danger: true },
      centered: true,
      onOk: () => {
        onClose();
      },
    });
  };

  const defaultFooter = (
    <>
      <Button
        key="cancel"
        onClick={requestClose}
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
    <>
      {modalContextHolder}
      <Modal
        open={open}
        onCancel={requestClose}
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
        closable={{ 'aria-label': 'Fechar' }}
        closeIcon={<CloseOutlined aria-label="Fechar" />}
        confirmLoading={loading}
        footer={footer ?? defaultFooter}
        styles={modalStyles}
        forceRender={forceRender}
      >
        <div ref={contentRef}>{children}</div>
      </Modal>
    </>
  );
}
