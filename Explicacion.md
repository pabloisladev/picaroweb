# **Aplicación móvil de Poker Texas Hold’em contra Bots**

---

# **1\. OBJETIVO DEL PRODUCTO**

Crear una aplicación móvil donde el usuario pueda:

* Jugar partidas completas de Texas Hold’em  
* Contra bots simulados  
* Elegir nivel de dificultad  
* Acumular fichas virtuales  
* Tener una experiencia fluida, clara y visualmente limpia  
* Jugar cómodamente desde cualquier tamaño de pantalla (responsive real)

La prioridad absoluta es:

Claridad visual \+ rapidez en acciones \+ experiencia táctil cómoda

---

# **2\. TIPO DE JUEGO**

Variante: **Texas Hold’em No Limit**

Formato inicial recomendado:

* Mesa de 6 jugadores (1 humano \+ 5 bots)  
* Alternativamente 1 vs 1 (modo rápido)

---

# **3\. ESTRUCTURA DE LA PARTIDA**

Cada partida incluye:

1. Reparto de 2 cartas privadas a cada jugador.  
2. Rondas:  
   * Preflop  
   * Flop (3 cartas comunitarias)  
   * Turn (1 carta)  
   * River (1 carta)  
3. Showdown si hay más de 1 jugador activo.

---

# **4\. DISEÑO RESPONSIVE (PUNTO MÁS IMPORTANTE)**

El programador debe priorizar:

## **4.1 Adaptabilidad total a:**

* Pantallas pequeñas (iPhone SE)  
* Pantallas grandes  
* Tablets  
* Orientación vertical (obligatoria)  
* Opcional: horizontal

---

## **4.2 Jerarquía visual obligatoria**

El usuario SIEMPRE debe ver claramente:

1. Sus cartas (zona inferior central)  
2. Botones de acción (zona inferior)  
3. Cartas comunitarias (zona central)  
4. Cantidad de fichas propias  
5. Tamaño del bote (pot)

Nada debe superponerse.

---

## **4.3 Layout estructural vertical recomendado**

Pantalla dividida en:

### **Zona superior:**

* 2–3 bots visibles  
* Fichas de cada uno  
* Indicador visual cuando es su turno

### **Zona central:**

* Cartas comunitarias  
* Bote visible en grande

### **Zona inferior:**

* Cartas del jugador  
* Fichas propias  
* Controles de apuesta  
* Botones de acción

---

# **5\. BOTONES DE ACCIÓN (UX CRÍTICO)**

Los botones deben ser:

* Grandes  
* Separados  
* Fácilmente presionables con pulgar

Acciones necesarias:

* Fold  
* Check  
* Call  
* Raise  
* All-in

---

## **5.1 Control de subida (Raise)**

Debe incluir:

Opción A (recomendada):

* Slider horizontal grande  
* Botones rápidos:  
  * x2  
  * 50%  
  * Pot  
  * All-in

Nunca usar teclado numérico pequeño.

---

# **6\. FLUJO DE TURNO**

Cuando es turno del jugador:

1. Se iluminan botones.  
2. Se activa slider si procede.  
3. Temporizador opcional visible (barra circular o línea decreciente).  
4. Si tiempo se agota → acción automática (Fold o Check).

---

# **7\. BOTS (NIVELES DE DIFICULTAD)**

Se requieren 3 niveles:

## **Fácil:**

* Juega muchas manos.  
* Hace errores frecuentes.  
* Calls excesivos.

## **Medio:**

* Juega rangos razonables.  
* Algunas subidas estratégicas.

## **Difícil:**

* Rango ajustado.  
* Faroles ocasionales.  
* Gestión coherente de stack.

No es necesario GTO perfecto.  
Debe parecer humano.

---

# **8\. SISTEMA DE FICHAS**

El usuario tendrá:

* Balance total acumulado.  
* Compra inicial por partida (ej: 1.000 fichas).  
* Si pierde todo → opción de:  
  * Recargar gratis cada X horas  
  * O reinicio básico

Datos a guardar localmente:

* Total chips acumulados  
* Máximo histórico  
* Nivel elegido más frecuente

Persistencia: almacenamiento local.

---

# **9\. ANIMACIONES NECESARIAS**

Obligatorias:

1. Reparto animado de cartas.  
2. Movimiento de fichas hacia el bote.  
3. Movimiento del bote hacia ganador.  
4. Resaltado visual del jugador activo.

---

# **10\. CLARIDAD VISUAL (PRIORIDAD UX)**

Reglas obligatorias:

* Nunca mostrar más de 2 fuentes tipográficas.  
* Números grandes y legibles.  
* Colores consistentes:  
  * Verde mesa  
  * Fichas diferenciadas  
* Animaciones suaves pero rápidas.  
* Sin exceso de efectos.

El usuario debe poder entender en menos de 1 segundo:

* Cuánto hay en el bote  
* Cuánto tiene él  
* Cuánto debe pagar

---

# **11\. ESTADO DE LA MESA**

Debe mostrarse claramente:

* Dealer button  
* Small blind  
* Big blind  
* Turno actual  
* Última acción realizada (ej: “Bot2 raises 200”)

---

