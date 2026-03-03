-- =============================================
-- Stored Procedure: sp_RealizarCierreCaja
-- Descripción: Calcula el total del sistema vs físico y cierra la sesión
-- =============================================

IF OBJECT_ID('sp_RealizarCierreCaja', 'P') IS NOT NULL
    DROP PROCEDURE sp_RealizarCierreCaja;
GO

CREATE PROCEDURE sp_RealizarCierreCaja
    @id_sesion INT
AS
BEGIN
    SET NOCOUNT ON;
    
    DECLARE @monto_apertura DECIMAL(15,2);
    DECLARE @monto_cierre_sistema DECIMAL(15,2);
    DECLARE @monto_cierre_fisico DECIMAL(15,2);
    DECLARE @diferencia DECIMAL(15,2);
    
    -- Obtener monto de apertura
    SELECT @monto_apertura = monto_apertura
    FROM Sesiones_Caja
    WHERE id_sesion = @id_sesion;
    
    -- Calcular total del sistema (Apertura + Transacciones + Facturas)
    DECLARE @total_transacciones DECIMAL(15,2) = 0;
    DECLARE @total_facturas DECIMAL(15,2) = 0;
    
    -- Sumar depósitos y restar retiros
    SELECT @total_transacciones = ISNULL(SUM(
        CASE 
            WHEN tipo_transaccion = 'Deposito' THEN monto
            WHEN tipo_transaccion = 'Retiro' THEN -monto
            ELSE 0
        END
    ), 0)
    FROM Transacciones_Bancarias
    WHERE id_sesion = @id_sesion;
    
    -- Sumar facturas
    SELECT @total_facturas = ISNULL(SUM(total_final), 0)
    FROM Facturas
    WHERE id_sesion = @id_sesion;
    
    -- Total del sistema
    SET @monto_cierre_sistema = @monto_apertura + @total_facturas;
    
    -- Obtener total físico del arqueo
    SELECT @monto_cierre_fisico = ISNULL(SUM(subtotal), 0)
    FROM Arqueo_Detalle
    WHERE id_sesion = @id_sesion;
    
    -- Calcular diferencia
    SET @diferencia = @monto_cierre_fisico - @monto_cierre_sistema;
    
    -- Actualizar sesión
    UPDATE Sesiones_Caja
    SET 
        fecha_cierre = GETDATE(),
        monto_cierre_sistema = @monto_cierre_sistema,
        monto_cierre_fisico = @monto_cierre_fisico,
        estado = 'Cerrada'
    WHERE id_sesion = @id_sesion;
    
    -- Retornar resultados
    SELECT 
        @monto_apertura as monto_apertura,
        @monto_cierre_sistema as monto_cierre_sistema,
        @monto_cierre_fisico as monto_cierre_fisico,
        @diferencia as diferencia,
        CASE 
            WHEN @diferencia > 0 THEN 'Sobrante'
            WHEN @diferencia < 0 THEN 'Faltante'
            ELSE 'Cuadrado'
        END as estado_cierre;
END;
GO
