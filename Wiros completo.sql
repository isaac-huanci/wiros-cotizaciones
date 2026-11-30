-- ============================================================
-- WIROS BD — Script de creación completa
-- Reconstruido a partir del código fuente (controllers) porque
-- el .sql original solo tenía las migraciones incrementales.
-- ============================================================

CREATE DATABASE IF NOT EXISTS wiros_bd
  CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;

USE wiros_bd;

-- ────────────────────────────────────────────────────────────
-- 1. USUARIOS (base de todo — sin dependencias)
-- Columnas confirmadas en usuarios.controller.js y auth.controller.js
-- ────────────────────────────────────────────────────────────
CREATE TABLE usuarios (
    id            INT           NOT NULL AUTO_INCREMENT,
    nombre        VARCHAR(100)  NOT NULL,
    apellido      VARCHAR(100)  NOT NULL,
    email         VARCHAR(150)  NOT NULL UNIQUE,
    password      VARCHAR(255)  NOT NULL,          -- hash bcrypt
    telefono      VARCHAR(20)   DEFAULT NULL,
    dni           VARCHAR(15)   DEFAULT NULL,
    foto_perfil   VARCHAR(255)  DEFAULT NULL,
    rol           ENUM('vendedor','admin','inventario') NOT NULL DEFAULT 'vendedor',
    estado        ENUM('activo','inactivo') NOT NULL DEFAULT 'activo',
    created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 2. CLIENTES
-- Columnas confirmadas en clientes.controller.js
-- ────────────────────────────────────────────────────────────
CREATE TABLE clientes (
    id            INT           NOT NULL AUTO_INCREMENT,
    razon_social  VARCHAR(200)  NOT NULL,
    nombre        VARCHAR(150)  NOT NULL,
    ruc           VARCHAR(15)   NOT NULL UNIQUE,
    telefono      VARCHAR(20)   DEFAULT NULL,
    email         VARCHAR(150)  DEFAULT NULL,
    created_by    INT           NOT NULL,
    created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_cliente_usuario FOREIGN KEY (created_by) REFERENCES usuarios(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 3. AUDITORIA
-- Usada en TODOS los controllers: (usuario_id, accion, detalle)
-- ────────────────────────────────────────────────────────────
CREATE TABLE auditoria (
    id           INT          NOT NULL AUTO_INCREMENT,
    usuario_id   INT          NOT NULL,
    accion       VARCHAR(50)  NOT NULL,
    detalle      VARCHAR(500) DEFAULT NULL,
    fecha        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_auditoria_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 4. COTIZACIONES
-- Columnas confirmadas: numero_correlativo, cliente_id, usuario_id,
-- tasa_igv_aplicada, subtotal, igv, total, observaciones, estado, fecha
-- estado incluye 'Reemplazada' (visto en update()) además de los
-- 4 estados validados en changeEstado()
-- ────────────────────────────────────────────────────────────
CREATE TABLE cotizaciones (
    id                  INT           NOT NULL AUTO_INCREMENT,
    numero_correlativo  VARCHAR(20)   NOT NULL UNIQUE,
    cliente_id          INT           NOT NULL,
    usuario_id          INT           NOT NULL,
    tasa_igv_aplicada   DECIMAL(5,4)  NOT NULL DEFAULT 0.18,
    subtotal            DECIMAL(12,2) NOT NULL,
    igv                 DECIMAL(12,2) NOT NULL,
    total                DECIMAL(12,2) NOT NULL,
    observaciones       VARCHAR(500)  DEFAULT NULL,
    estado              ENUM('Pendiente','Enviada','Aprobada','Rechazada','Reemplazada')
                         NOT NULL DEFAULT 'Pendiente',
    fecha               DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_cot_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_cot_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 5. DETALLE_COTIZACION
-- Columnas confirmadas: cotizacion_id, producto_id, descripcion,
-- cantidad, precio_unitario, subtotal
-- producto_id nullable (se agrega FK después, ver sección 8)
-- ────────────────────────────────────────────────────────────
CREATE TABLE detalle_cotizacion (
    id               INT           NOT NULL AUTO_INCREMENT,
    cotizacion_id    INT           NOT NULL,
    descripcion      VARCHAR(300)  NOT NULL,
    cantidad         INT           NOT NULL,
    precio_unitario  DECIMAL(12,2) NOT NULL,
    subtotal         DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_detcot_cotizacion FOREIGN KEY (cotizacion_id) REFERENCES cotizaciones(id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 6. PRODUCTOS
-- ────────────────────────────────────────────────────────────
CREATE TABLE productos (
    id             INT           NOT NULL AUTO_INCREMENT,
    nombre         VARCHAR(200)  NOT NULL,
    codigo         VARCHAR(30)   NULL,
    descripcion    VARCHAR(300)  DEFAULT NULL,
    precio         DECIMAL(12,2) NOT NULL,
    unidad_medida  VARCHAR(15)   NOT NULL DEFAULT 'UNIDAD',
    categoria      ENUM('Servidores','Componentes') NOT NULL DEFAULT 'Componentes',
    created_by     INT           NOT NULL,
    estado         ENUM('activo','inactivo') NOT NULL DEFAULT 'activo',
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_producto_usuario FOREIGN KEY (created_by) REFERENCES usuarios(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 7. INVENTARIO
-- ────────────────────────────────────────────────────────────
CREATE TABLE inventario (
    id             INT      NOT NULL AUTO_INCREMENT,
    producto_id    INT      NOT NULL UNIQUE,
    stock_actual   INT      NOT NULL DEFAULT 0,
    stock_minimo   INT      NOT NULL DEFAULT 0,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_inventario_producto FOREIGN KEY (producto_id) REFERENCES productos(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 8. Vincular detalle_cotizacion con productos (ahora que productos existe)
-- ────────────────────────────────────────────────────────────
ALTER TABLE detalle_cotizacion
    ADD COLUMN producto_id INT NULL AFTER cotizacion_id,
    ADD CONSTRAINT fk_detalle_producto FOREIGN KEY (producto_id) REFERENCES productos(id)
        ON UPDATE CASCADE ON DELETE SET NULL;

-- ────────────────────────────────────────────────────────────
-- 9. MOVIMIENTOS_INVENTARIO
-- ────────────────────────────────────────────────────────────
CREATE TABLE movimientos_inventario (
    id             INT          NOT NULL AUTO_INCREMENT,
    producto_id    INT          NOT NULL,
    tipo           ENUM('entrada','salida') NOT NULL,
    cantidad       INT          NOT NULL,
    motivo         VARCHAR(200) NOT NULL,
    cotizacion_id  INT          DEFAULT NULL,
    usuario_id     INT          NOT NULL,
    fecha          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_mov_producto    FOREIGN KEY (producto_id)   REFERENCES productos(id)     ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_mov_cotizacion  FOREIGN KEY (cotizacion_id) REFERENCES cotizaciones(id)  ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_mov_usuario     FOREIGN KEY (usuario_id)    REFERENCES usuarios(id)      ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 10. COMPROBANTE_VENTA
-- ────────────────────────────────────────────────────────────
CREATE TABLE comprobante_venta (
    id                   INT           NOT NULL AUTO_INCREMENT,
    numero_correlativo   VARCHAR(20)   NOT NULL UNIQUE,
    cotizacion_id        INT           NOT NULL,
    cliente_id           INT           NOT NULL,
    usuario_id           INT           NOT NULL,
    forma_pago           VARCHAR(20)   NOT NULL DEFAULT 'EFECTIVO',
    cond_venta           VARCHAR(20)   NOT NULL DEFAULT 'CONTADO',
    subtotal             DECIMAL(12,2) NOT NULL,
    igv                  DECIMAL(12,2) NOT NULL,
    total                DECIMAL(12,2) NOT NULL,
    fecha                DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_comp_cotizacion FOREIGN KEY (cotizacion_id) REFERENCES cotizaciones(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_comp_cliente    FOREIGN KEY (cliente_id)    REFERENCES clientes(id)     ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_comp_usuario    FOREIGN KEY (usuario_id)    REFERENCES usuarios(id)     ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ────────────────────────────────────────────────────────────
-- 11. DETALLE_COMPROBANTE
-- ────────────────────────────────────────────────────────────
CREATE TABLE detalle_comprobante (
    id               INT           NOT NULL AUTO_INCREMENT,
    comprobante_id   INT           NOT NULL,
    producto_id      INT           DEFAULT NULL,
    codigo           VARCHAR(30)   NULL,
    unidad_medida    VARCHAR(15)   NOT NULL DEFAULT 'UNIDAD',
    descripcion      VARCHAR(300)  NOT NULL,
    cantidad         INT           NOT NULL,
    precio_unitario  DECIMAL(12,2) NOT NULL,
    subtotal         DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_detcomp_comprobante FOREIGN KEY (comprobante_id) REFERENCES comprobante_venta(id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


USE wiros_bd;

CREATE TABLE envios (
    id             INT          NOT NULL AUTO_INCREMENT,
    cotizacion_id  INT          NOT NULL,
    usuario_id     INT          NOT NULL,
    canal          VARCHAR(20)  NOT NULL,
    destinatario   VARCHAR(150) NOT NULL,
    estado         VARCHAR(20)  NOT NULL DEFAULT 'enviado',
    fecha          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_envio_cotizacion FOREIGN KEY (cotizacion_id) REFERENCES cotizaciones(id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_envio_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;



-- ────────────────────────────────────────────────────────────
-- Índices
-- ────────────────────────────────────────────────────────────
CREATE INDEX idx_inventario_stock ON inventario(stock_actual);
CREATE INDEX idx_mov_producto     ON movimientos_inventario(producto_id);
CREATE INDEX idx_comp_cotizacion  ON comprobante_venta(cotizacion_id);






